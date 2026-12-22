"""Manual live-R2 diagnostic; intentionally excluded from pytest discovery."""

from io import BytesIO
from app.infrastructure.storage.r2 import upload_pdf, r2_client, BUCKET_NAME

pdf_content = BytesIO(b"%PDF-1.4\nTest PDF content")

object_key = "test/sample.pdf"

upload_pdf(pdf_content, object_key)

print("PDF uploaded successfully!")

# Verify the uploaded object
response = r2_client.head_object(
    Bucket=BUCKET_NAME,
    Key=object_key
)

print("File size:", response["ContentLength"])
print("Content type:", response["ContentType"])