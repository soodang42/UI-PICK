"""Derive opaque foreground/surface pairs for the offline component studies."""
from functools import lru_cache
import re

_BUTTON = ('solid', 'outline', 'tint', 'ink')
_BAR = ('plain', 'line', 'island', 'inverse')
_ACTIVE = ('pill', 'line', 'block')
_COLORS = ('bg', 'ink', 'accent', 'secondaryInk', 'buttonFill', 'buttonInk',
           'buttonEdge', 'navFill', 'navInk', 'activeFill', 'activeInk',
           'activeEdge', 'overlayInk', 'overlayFill')
_HEX = re.compile(r'#[0-9a-fA-F]{6}')
_LINEAR = tuple(n/12.92 if n <= .04045 else ((n+.055)/1.055)**2.4
                for n in (i/255 for i in range(256)))


@lru_cache(maxsize=8192)
def _channels(value):
    return tuple(int(value[i:i+2],16) for i in (1,3,5))


@lru_cache(maxsize=8192)
def _light(value):
    r,g,b = _channels(value)
    return .05+.2126*_LINEAR[r]+.7152*_LINEAR[g]+.0722*_LINEAR[b]


def _contrast(a,b):
    x,y = _light(a),_light(b)
    return x/y if x>y else y/x


def _mix(a,b,fraction):
    return '#%02X%02X%02X' % tuple(round(x+(y-x)*fraction)
                                 for x,y in zip(_channels(a),_channels(b)))


def _readable(fg,bg,ratio=4.5):
    """Find a passing shade, checking the final rounded sRGB value at each step."""
    if _contrast(fg,bg)>=ratio:
        return fg
    # At least one of black and white exceeds 4.5 for any opaque sRGB color.
    high=max(('#000000','#FFFFFF'),key=lambda c:_contrast(c,bg))
    lo,hi=0.,1.
    for _ in range(9):
        mid=(lo+hi)/2
        shade=_mix(fg,high,mid)
        if _contrast(shade,bg)>=ratio:
            hi=mid
        else:
            lo=mid
    return _mix(fg,high,hi)


def _on(surface,a,b):
    return _readable(max((a,b),key=lambda c:_contrast(c,surface)),surface)


@lru_cache(maxsize=4096)
def _derive(bg,ink,accent,button,bar,active):
    quiet=_readable(_mix(ink,bg,.34),bg)
    if button=='outline':
        fill=bg
        label=_readable(accent,fill)
    elif button=='tint':
        fill=_mix(bg,accent,.16)
        label=_readable(_mix(accent,ink,.25),fill)
    else:
        fill=ink if button=='ink' else accent
        label=_on(fill,bg,ink)
    edge=_readable(ink if button=='ink' else accent,bg,3.)
    if button=='tint' and _contrast(edge,fill)<3.:
        # Use the already legible base ink where the tinted surface needs it.
        edge=ink

    nav=ink if bar=='inverse' else _mix(bg,ink,.06) if bar=='island' else bg
    nav_text=_readable(_mix(bg if bar=='inverse' else ink,nav,.25),nav)
    # Inverse menus may have nearly the same luminance as the accent.
    indicator=_readable(accent,nav,3.)
    if active=='line':
        selected=nav
        selected_text=_readable(indicator,selected)
    else:
        selected=indicator if active=='block' else _readable(_mix(indicator,nav,.14),nav,3.)
        selected_text=_on(selected,bg,ink)

    # This surface is explicitly opaque. There is no contrast guarantee for
    # text placed on the raw pixels of a still-unknown photograph.
    dark,light=sorted((ink,bg),key=_light)
    overlay=_mix(dark,accent,.12)
    return (quiet,fill,label,edge,nav,nav_text,selected,selected_text,
            indicator,_readable(light,overlay),overlay)


def _known(style):
    return (isinstance(style,dict) and style.get('bar') in _BAR
            and style.get('active') in _ACTIVE and style.get('button') in _BUTTON)


def _valid_color(s):
    return isinstance(s,str) and bool(_HEX.fullmatch(s))


def resolve(style:dict)->dict:
    """Supply only additional tokens. The source study stays unchanged."""
    if not _known(style) or not all(_valid_color(style.get(k)) for k in _COLORS[:3]):
        raise ValueError('Invalid base palette or component type')
    colors=tuple(style[k].upper() for k in _COLORS[:3])
    values=_derive(*colors,style['button'],style['bar'],style['active'])
    return dict(zip(_COLORS[3:],values,strict=True))


def validate(style:dict)->bool:
    """Verify the actual serialized values, including manually changed tokens."""
    if not _known(style) or not all(_valid_color(style.get(k)) for k in _COLORS):
        return False
    texts=(('ink','bg'),('secondaryInk','bg'),('buttonInk','buttonFill'),
           ('navInk','navFill'),('activeInk','activeFill'),('overlayInk','overlayFill'))
    edges=[('accent','bg'),('buttonEdge','bg'),('activeEdge','navFill')]
    if style['button']=='outline':
        edges.append(('buttonEdge','buttonFill'))
    if style['active']=='line':
        edges.append(('activeEdge','activeFill'))
    else:
        edges.append(('activeFill','navFill'))
    return (all(_contrast(style[a],style[b])>=4.5 for a,b in texts)
            and all(_contrast(style[a],style[b])>=3 for a,b in edges))
