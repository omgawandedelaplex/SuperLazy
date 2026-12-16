from bson import ObjectId

from app.db.mongodb import items_collection
from app.storage.r2 import download_pdf
from app.modules.pdf.processor import extract_pdf_pages


# Replace with the item ID returned by your PDF upload endpoint
item_id = "6b2276d9eb8927eb7c524c87"

item = items_collection.find_one({
    "_id": ObjectId(item_id),
    "type": "pdf"
})

if not item:
    raise Exception("PDF item not found in MongoDB")

print("Found PDF:", item["title"])

# Download PDF from R2
pdf_file = download_pdf(item["storage_key"])

print("PDF downloaded from R2 successfully")

# Extract pages
pages = extract_pdf_pages(pdf_file)

print(f"Total extracted pages: {len(pages)}")

for page in pages:
    print(f"\nPage: {page['page_number']}")
    print(page["text"][:200])