"""Read bounded, public document content without forwarding browser credentials."""
import base64
from contextlib import closing
from email.message import Message
from html.parser import HTMLParser
import http.client
from io import BytesIO
from ipaddress import ip_address, ip_network
import json
import re
import socket
from time import monotonic
from urllib.parse import quote, unquote, urljoin, urlsplit
from uuid import UUID

from pypdf import PdfReader, apply_configuration
from pypdf.errors import PdfReadError


MAX_BODY = 2 * 1024 * 1024
MAX_TEXT = 24_000
NOTION_API = "https://app.notion.com/api/v3/loadPageChunk"
NOTION_ID = re.compile(r"([0-9a-f]{8}(?:-?[0-9a-f]{4}){3}-?[0-9a-f]{12})/?$", re.I)
TRANSITION_NETWORKS = tuple(map(ip_network, ("64:ff9b::/96", "64:ff9b:1::/48", "2002::/16", "2001::/32")))


class LinkError(Exception):
    def __init__(self, code):
        self.code = code
        super().__init__(code)


def target(url):
    if re.search(r"[\x00-\x20\x7f\\]", url):
        raise LinkError("invalid_link")
    try:
        parts = urlsplit(url)
        default_port = {"http": 80, "https": 443}.get(parts.scheme)
        host = (parts.hostname or "").rstrip(".").encode("idna").decode("ascii")
        if (not default_port or not host or parts.username is not None or parts.password is not None
                or parts.port not in (None, default_port) or "%" in host):
            raise ValueError
    except (ValueError, UnicodeError):
        raise LinkError("invalid_link") from None
    return parts, host, default_port


def public_address(address):
    ip = ip_address(address)
    return (ip.is_global and not ip.is_multicast and not ip.is_reserved
            and not any(ip in network for network in TRANSITION_NETWORKS))


def connect_public(host, port, timeout):
    addresses = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    if not addresses or not all(public_address(item[4][0]) for item in addresses):
        raise LinkError("private_link")
    deadline = monotonic() + timeout
    for family, kind, proto, _, address in addresses:
        peer = socket.socket(family, kind, proto)
        try:
            peer.settimeout(max(0.01, deadline - monotonic()))
            peer.connect(address)
            return peer
        except OSError:
            peer.close()
            if monotonic() >= deadline:
                break
    raise LinkError("link_unavailable")


def open_public_socket(address, timeout, _source_address):
    # Connect to the checked socket address. HTTPS still uses the original
    # hostname for SNI and certificate verification.
    return connect_public(*address, timeout)


def fetch_public(url, payload=None):
    deadline = monotonic() + 12
    for _ in range(5):
        parts, host, port = target(url)
        remaining = deadline - monotonic()
        if remaining <= 0:
            raise LinkError("link_unavailable")
        connect = http.client.HTTPSConnection if parts.scheme == "https" else http.client.HTTPConnection
        path = quote(parts.path or "/", safe="/%:@!$&'()*+,;=~")
        if parts.query:
            path += "?" + quote(parts.query, safe="%/:@!$&'()*+,;=?~")
        headers = {"Accept-Encoding": "identity", "User-Agent": "UI-PICK/2.0"}
        if payload is not None:
            headers["Content-Type"] = "application/json"
        try:
            with closing(connect(host, port, timeout=min(remaining, 4))) as conn:
                conn._create_connection = open_public_socket
                conn.request("GET" if payload is None else "POST", path, payload, headers)
                with closing(conn.getresponse()) as res:
                    if res.status in (301, 302, 303, 307, 308) and payload is None and res.getheader("Location"):
                        url = urljoin(url, res.getheader("Location"))
                        continue
                    if res.status in (401, 403, 404, 410):
                        raise LinkError("link_access")
                    if res.status != 200 or res.getheader("Content-Encoding", "identity").lower() != "identity":
                        raise LinkError("link_unavailable")
                    if res.length is not None and res.length > MAX_BODY:
                        raise LinkError("link_too_large")
                    body = bytearray()
                    while True:
                        if monotonic() > deadline:
                            raise LinkError("link_unavailable")
                        chunk = res.read1(16384)
                        if not chunk:
                            break
                        body.extend(chunk)
                        if len(body) > MAX_BODY:
                            raise LinkError("link_too_large")
                    return url, res.getheader("Content-Type", ""), bytes(body)
        except (OSError, http.client.HTTPException, ValueError):
            raise LinkError("link_unavailable") from None
    raise LinkError("link_unavailable")


class PageText(HTMLParser):
    ignored = {"head", "script", "style", "template", "noscript", "svg", "nav", "footer", "aside", "form"}
    separators = {"p", "br", "div", "li", "tr", "section", "blockquote", "pre", "h1", "h2", "h3", "h4", "h5", "h6"}
    void = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}

    def __init__(self):
        super().__init__()
        self.name = []
        self.body = []
        self.main = []
        self.stack = []
        self.skip = self.primary = self.title = 0
        self.references = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "link" and attrs.get("rel") == "canonical":
            self.references.append(attrs.get("href") or "")
        if tag == "meta" and attrs.get("property") == "og:url":
            self.references.append(attrs.get("content") or "")
        if tag in self.separators:
            self.handle_data("\n")
        if tag in ("td", "th"):
            self.handle_data("\t")
        if tag not in self.void:
            if len(self.stack) >= 256:
                raise LinkError("link_unreadable")
            frame = (tag, tag in self.ignored or "hidden" in attrs or attrs.get("aria-hidden") == "true",
                     tag in ("main", "article") or attrs.get("role") == "main", tag == "title")
            self.stack.append(frame)
            self.skip += frame[1]
            self.primary += frame[2]
            self.title += frame[3]

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        self.handle_endtag(tag)

    def handle_endtag(self, tag):
        if tag in self.void:
            return
        if tag in self.separators:
            self.handle_data("\n")
        for index in range(len(self.stack) - 1, -1, -1):
            if self.stack[index][0] == tag:
                for _, skip, primary, title in self.stack[index:]:
                    self.skip -= skip
                    self.primary -= primary
                    self.title -= title
                del self.stack[index:]
                break

    def handle_data(self, data):
        if self.title:
            self.name.append(data)
        if not self.skip:
            self.body.append(data)
            if self.primary:
                self.main.append(data)


def tidy(text):
    text = re.sub(r"[\x00-\x08\x0b-\x1f\x7f]", " ", text)
    lines = [re.sub(r"[^\S\n]+", " ", line).strip() for line in text.split("\n")]
    return "\n".join(line for line in lines if line).strip()


def notion_host(host):
    return host in {"notion.so", "www.notion.so", "app.notion.com", "notion.site"} or host.endswith((".notion.site", ".notion.so"))


def notion_id(url):
    parts, host, _ = target(url)
    match = NOTION_ID.search(unquote(parts.path)) if notion_host(host) else None
    return str(UUID(match[1])) if match else None


def notion_text(page_id, fetch):
    records = {}
    cursor = {"stack": []}
    for number in range(4):
        request = dict(pageId=page_id, limit=100, chunkNumber=number, cursor=cursor, verticalColumns=False)
        _, _, body = fetch(NOTION_API, json.dumps(request).encode())
        data = json.loads(body)
        records.update(data.get("recordMap", {}).get("block", {}))
        cursor = data.get("cursor") or {}
        if not cursor.get("stack"):
            break
    truncated = bool(cursor.get("stack"))

    def block(block_id):
        value = records.get(block_id, {}).get("value") or {}
        return value.get("value", value)

    def title(value):
        props = value.get("properties") or {}
        fields = [props.get("title")] if value.get("type") != "table_row" else list(props.values())
        return " | ".join("".join(t[0] for t in fragments if isinstance(t, list) and t and isinstance(t[0], str))
                          for fragments in fields if isinstance(fragments, list))

    root = block(page_id)
    if not root or root.get("type") not in {"page", "collection_view_page"}:
        raise LinkError("link_access")
    lines, seen = [], {page_id}

    def visit(value, depth):
        nonlocal truncated
        if depth >= 24:
            truncated = True
            return
        for child in value.get("content", []):
            if child in seen:
                continue
            seen.add(child)
            node = block(child)
            if not node:
                truncated = True
                continue
            line = title(node)
            if line:
                lines.append(line)
            if node.get("type") not in {"page", "collection_view_page"}:
                visit(node, depth + 1)

    visit(root, 0)
    return title(root), "\n".join(lines), truncated


def pdf_text(body):
    try:
        with apply_configuration(maximum_declared_stream_length=MAX_BODY, zlib_maximum_output_length=4 * MAX_BODY,
                                 array_based_stream_maximum_output_length=4 * MAX_BODY,
                                 stream_decoding_work_maximum_length=16 * MAX_BODY):
            pdf = PdfReader(BytesIO(body), strict=True)
            if pdf.is_encrypted:
                raise LinkError("link_access")
            count = len(pdf.pages)
            lines, chars = [], 0
            for index in range(min(count, 20)):
                text = pdf.pages[index].extract_text() or ""
                lines.append(text)
                chars += len(text)
                if chars > MAX_TEXT:
                    return "\n".join(lines), True
            return "\n".join(lines), count > 20
    except (PdfReadError, ValueError, KeyError, RecursionError):
        raise LinkError("link_unreadable") from None


def result(name, text, truncated=False):
    text = tidy(text)
    if not text:
        raise LinkError("link_empty")
    return dict(name=tidy(name)[:140], text=text[:MAX_TEXT], truncated=truncated or len(text) > MAX_TEXT)


def read_link(url, fetch=fetch_public):
    parts, host, _ = target(url)
    docs = re.fullmatch(r"/document/d/([A-Za-z0-9_-]+)(?:/[^/]*)?/?", parts.path) if host == "docs.google.com" else None
    if docs:
        url = f"https://docs.google.com/document/d/{docs[1]}/export?format=txt"
    page_id = notion_id(url)
    if page_id:
        try:
            name, text, truncated = notion_text(page_id, fetch)
            return result(name or host, text, truncated)
        except (ValueError, AttributeError, TypeError):
            raise LinkError("link_unreadable") from None
    final_url, content_type, body = fetch(url)
    final, final_host, _ = target(final_url)
    if final_host == "accounts.google.com":
        raise LinkError("link_access")
    name = final_host
    if body.startswith(b"%PDF-"):
        return result(name, *pdf_text(body))
    ext = final.path.rsplit(".", 1)[-1].lower()
    mime = content_type.partition(";")[0].strip().lower()
    if mime == "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
        ext = "docx"
    if body.startswith(b"PK\x03\x04") and ext in {"docx", "hwpx"}:
        return dict(name=unquote(final.path.rsplit("/", 1)[-1])[:120] or name + "." + ext,
                    document=base64.b64encode(body).decode(), extension=ext)
    if mime not in {"text/html", "application/xhtml+xml", "application/json", "application/xml"} and not mime.startswith("text/"):
        raise LinkError("link_unreadable")
    message = Message()
    message["content-type"] = content_type
    try:
        text = body.decode(message.get_content_charset() or "utf-8-sig", errors="replace")
    except (LookupError, ValueError):
        raise LinkError("link_unreadable") from None
    if mime not in {"text/html", "application/xhtml+xml"}:
        return result(name, text)
    html = PageText()
    html.feed(text)
    html.close()
    if notion_host(final_host):
        try:
            page_id = next((found for ref in [final_url, *html.references]
                            if (found := notion_id(urljoin(final_url, ref)))), None)
            if page_id:
                name, text, truncated = notion_text(page_id, fetch)
                return result(name or final_host, text, truncated)
        except (ValueError, AttributeError, TypeError):
            raise LinkError("link_unreadable") from None
    return result("".join(html.name) or name, "".join(html.main) if tidy("".join(html.main)) else "".join(html.body))
