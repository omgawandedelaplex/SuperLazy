from pathlib import Path

from app.modules.pdf.processor import extract_pdf_pages
from app.modules.pdf.pdf_chunking import create_pdf_chunks


def test_extract_pdf_pages_from_sample():
    sample_pdf = Path(__file__).with_name("sample.pdf")

    pages = extract_pdf_pages(sample_pdf)

    assert pages
    assert all(page["text"].strip() for page in pages)
    assert [page["page_number"] for page in pages] == sorted(
        page["page_number"] for page in pages
    )


def test_create_pdf_chunks_keeps_page_metadata():
    pages = [
        {"text": "Text from the first page.", "page_number": 1},
        {"text": "Text from the second page.", "page_number": 2},
    ]

    chunks = create_pdf_chunks(pages)

    assert chunks == [
        {
            "text": "Text from the first page.",
            "page_number": 1,
            "chunk_index": 0,
        },
        {
            "text": "Text from the second page.",
            "page_number": 2,
            "chunk_index": 0,
        },
    ]
