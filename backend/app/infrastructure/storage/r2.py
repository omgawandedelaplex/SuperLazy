import os
import boto3
from dotenv import load_dotenv
from io import BytesIO

load_dotenv()

r2_client = boto3.client(
    "s3",
    endpoint_url=os.getenv("R2_ENDPOINT_URL"),
    aws_access_key_id=os.getenv("R2_ACCESS_KEY_ID"),
    aws_secret_access_key=os.getenv("R2_SECRET_ACCESS_KEY"),
    region_name="auto",
)

BUCKET_NAME = os.getenv("R2_BUCKET_NAME")

def upload_pdf(file, object_key, content_type="application/pdf"):
    r2_client.upload_fileobj(
        file,
        BUCKET_NAME,
        object_key,
        ExtraArgs={
            "ContentType": content_type
        }
    )

    return object_key


def delete_pdf(object_key):
    r2_client.delete_object(
        Bucket=BUCKET_NAME,
        Key=object_key
    )
    
    
    
 
def download_pdf(object_key):
    response = r2_client.get_object(
        Bucket=BUCKET_NAME,
        Key=object_key
    )

    pdf_content = response["Body"].read()

    return BytesIO(pdf_content)