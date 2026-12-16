from pypdf import PdfReader


def extract_pdf_pages(pdf_file):
    reader = PdfReader(pdf_file)

    pages = []

    for page_number, page in enumerate(reader.pages, start=1):
        text = page.extract_text() or ""
        text = text.strip()

        if not text:
            continue

        pages.append({
            "text": text,
            "page_number": page_number
        })

    return pages