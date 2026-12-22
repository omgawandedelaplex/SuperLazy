"""Manually download and inspect a PDF item using live MongoDB and R2."""

import argparse


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("item_id", help="MongoDB ID of an uploaded PDF item")
    item_id = parser.parse_args().item_id

    from bson import ObjectId

    from app.infrastructure.database.mongodb import items_collection
    from app.modules.pdf.extraction import extract_pdf_pages
    from app.infrastructure.storage.r2 import download_pdf

    item = items_collection.find_one(
        {"_id": ObjectId(item_id), "type": "pdf"}
    )
    if not item:
        parser.error("PDF item not found in MongoDB")

    print("Found PDF:", item["title"])
    pdf_file = download_pdf(item["storage_key"])
    pages = extract_pdf_pages(pdf_file)
    print(f"Total extracted pages: {len(pages)}")

    for page in pages:
        print(f"\nPage: {page['page_number']}")
        print(page["text"][:200])


if __name__ == "__main__":
    main()
