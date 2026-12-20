from rest_framework.views import exception_handler


def api_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is not None and isinstance(response.data, dict):
        if "detail" not in response.data:
            response.data = {"detail": "Please check the submitted values.", "fields": response.data}
    return response
