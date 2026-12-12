import json
import logging
import os
from typing import TypeVar

from openai import OpenAI
from pydantic import BaseModel


logger = logging.getLogger(__name__)
ResponseModel = TypeVar("ResponseModel", bound=BaseModel)


def request_openai(
    response_model: type[ResponseModel], instructions: str, context: dict
) -> ResponseModel | None:
    api_key = os.getenv("OPENAI_API_KEY", "").strip()
    if not api_key:
        return None

    try:
        with OpenAI(api_key=api_key, timeout=10.0, max_retries=0) as client:
            response = client.responses.parse(
                model="gpt-4o-mini",
                instructions=instructions,
                input=json.dumps(context, ensure_ascii=False, allow_nan=False),
                text_format=response_model,
                max_output_tokens=2500,
                store=False,
            )
            if response.status == "completed" and response.output_parsed is not None:
                return response.output_parsed
    except Exception as error:
        # Keep SDK and response parsing failures out of the endpoint's fallback path.
        logger.warning("OpenAI request failed (%s)", type(error).__name__)
    return None
