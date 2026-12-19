"""Desktop-only entry point. Never expose the local service to other hosts."""
from .api import build_api
from .service import Service


def create_app(service=None):
    return build_api(service or Service())


app = create_app()
