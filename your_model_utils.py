# your_model_utils.py

from PIL import Image
import os

def model_predict(model, image_path):
    """
    Runs YOLOv8 model prediction on an image and extracts defect details.

    Args:
        model: The loaded YOLO model.
        image_path: Path to the input image.

    Returns:
        A tuple containing:
        - output_filename (str): The filename of the saved image with predictions.
        - defects (list): A list of dictionaries, each describing a detected defect.
    """
    # Run detection
    results = model(image_path)
    result = results[0] # Get the first result

    # Define the output path for the image with bounding boxes
    output_filename = f"pred_{os.path.basename(image_path)}"
    save_path = os.path.join("uploads", output_filename)
    
    # Save the image with bounding boxes
    result.save(filename=save_path)

    # Extract defect details
    boxes = result.boxes
    names = result.names
    defects_found = []
    for i in range(len(boxes.cls)):
        defects_found.append({
            "class_name": names[int(boxes.cls[i])],
            "confidence": float(boxes.conf[i]),
            "box": [round(coord) for coord in boxes.xyxy[i].tolist()] # [x1, y1, x2, y2]
        })

    return output_filename, defects_found




