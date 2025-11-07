# main.py

from fastapi import FastAPI, File, UploadFile, Request
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import shutil
import uuid
import os
from ultralytics import YOLO

# Assuming your_model_utils.py is in the same directory
from your_model_utils import model_predict

# --- App Initialization ---
app = FastAPI(title="PCB Defect Detection API")
model = YOLO("last.pt") # Load your trained model

# --- CORS Middleware ---
# This allows your frontend (even on a different port) to communicate with this backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Allows all origins
    allow_credentials=True,
    allow_methods=["*"], # Allows all methods
    allow_headers=["*"], # Allows all headers
)

# --- Static File Serving ---
# Create 'uploads' directory if it doesn't exist
os.makedirs("uploads", exist_ok=True)
# This serves files from the 'uploads' directory under the path '/uploads'
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")


# --- API Endpoints ---
@app.post("/predict/")
async def predict(request: Request, file: UploadFile = File(...)):
    """
    Accepts an image file, performs defect detection, and returns results.
    """
    try:
        # Generate a unique filename
        image_id = str(uuid.uuid4())
        image_extension = os.path.splitext(file.filename)[1]
        image_path = os.path.join("uploads", f"{image_id}{image_extension}")

        # Save the uploaded file
        with open(image_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        # Run prediction and get results
        output_filename, defects = model_predict(model, image_path)

        # Construct the full URL for the processed image
        base_url = str(request.base_url)
        processed_image_url = f"{base_url}uploads/{output_filename}"

        return JSONResponse(
            status_code=200,
            content={
                "message": "Prediction successful!",
                "processed_image_url": processed_image_url,
                "defects": defects,
                "defect_count": len(defects)
            }
        )

    except Exception as e:
        return JSONResponse(
            status_code=500,
            content={"message": f"An error occurred: {str(e)}"}
        )

# Optional: Add a root endpoint for basic API health check
@app.get("/")
def read_root():
    return {"status": "PCB Defect Detection API is running."}