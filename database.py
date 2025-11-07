# database.py

import motor.motor_asyncio
from bson import ObjectId

# --- IMPORTANT: Replace with your MongoDB connection string ---
MONGO_DETAILS = "mongodb+srv://raslen:<db_password>@cluster0.ujm9ujm.mongodb.net/"
# Example for Atlas: "mongodb+srv://user:pass@cluster0.xyz.mongodb.net/?retryWrites=true&w=majority"

client = motor.motor_asyncio.AsyncIOMotorClient(MONGO_DETAILS)

# 'pcb_analysis' is the database name
database = client.pcb_analysis

# 'predictions' is the collection name (like a table in SQL)
prediction_collection = database.get_collection("predictions")

# Helper function to parse MongoDB results
def prediction_helper(prediction) -> dict:
    """
    Parses a MongoDB document into a dictionary, converting ObjectId to a string.
    """
    return {
        "id": str(prediction["_id"]),
        "original_filename": prediction["original_filename"],
        "processed_image_url": prediction["processed_image_url"],
        "defects": prediction["defects"],
        "defect_count": prediction["defect_count"],
        "timestamp": prediction["timestamp"],
    }