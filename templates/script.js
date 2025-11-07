// script.js

document.addEventListener("DOMContentLoaded", () => {
    // --- DOM Element References ---
    const uploadArea = document.getElementById("upload-area");
    const imageInput = document.getElementById("imageInput");
    const browseBtn = document.getElementById("browse-btn");
    const imagePreviewContainer = document.getElementById("image-preview-container");
    const imagePreview = document.getElementById("image-preview");
    const removeImageBtn = document.getElementById("remove-image-btn");
    const loader = document.getElementById("loader");
    const resultsSection = document.getElementById("results-section");
    const resultImage = document.getElementById("result-image");
    const defectCount = document.getElementById("defect-count");
    const defectList = document.getElementById("defect-list");
    const errorMessage = document.getElementById("error-message");

    // Feedback elements (may be null if not present in HTML)
    const feedbackBtn = document.getElementById("feedback-btn");
    const feedbackModal = document.getElementById("feedback-modal");
    const closeModal = document.getElementById("close-modal");
    const submitFeedback = document.getElementById("submit-feedback");
    const feedbackText = document.getElementById("feedback-text");

    // API endpoints - adapt if needed
    const API_URL = "http://127.0.0.1:8000/predict/"; // model prediction endpoint
    const SAVE_PREDICTION_URL = "http://localhost:5000/save-prediction"; // node server to save prediction
    const SAVE_FEEDBACK_URL = "http://localhost:5000/save-feedback"; // node server to save feedback

    // state
    let currentImageId = ""; // will hold the id used to save feedback / link to DB

    // --- Helper utility functions ---
    function showError(message) {
        if (!errorMessage) return;
        errorMessage.textContent = message;
        errorMessage.classList.remove("hidden");
    }

    function hideError() {
        if (!errorMessage) return;
        errorMessage.classList.add("hidden");
        errorMessage.textContent = "";
    }

    function resetUI() {
        if (imageInput) imageInput.value = "";
        if (imagePreviewContainer) imagePreviewContainer.classList.add("hidden");
        if (uploadArea) uploadArea.classList.remove("hidden");
        if (resultsSection) resultsSection.classList.add("hidden");
        if (loader) loader.classList.add("hidden");
        if (feedbackBtn) feedbackBtn.classList.add("hidden");
        hideError();
        currentImageId = "";
    }

    // --- Event Listeners ---
    if (browseBtn) browseBtn.addEventListener("click", () => imageInput && imageInput.click());
    if (uploadArea) uploadArea.addEventListener("click", () => imageInput && imageInput.click());

    if (imageInput) {
        imageInput.addEventListener("change", (event) => {
            const file = event.target.files && event.target.files[0];
            if (file) handleFile(file);
        });
    }

    if (uploadArea) {
        uploadArea.addEventListener("dragover", (event) => {
            event.preventDefault();
            uploadArea.classList.add("drag-over");
        });

        uploadArea.addEventListener("dragleave", () => {
            uploadArea.classList.remove("drag-over");
        });

        uploadArea.addEventListener("drop", (event) => {
            event.preventDefault();
            uploadArea.classList.remove("drag-over");
            const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
            if (file) handleFile(file);
        });
    }

    if (removeImageBtn) removeImageBtn.addEventListener("click", resetUI);

    // Feedback modal event listeners (guarded in case elements missing)
    if (feedbackBtn && feedbackModal && closeModal && submitFeedback && feedbackText) {
        feedbackBtn.addEventListener("click", () => {
            feedbackModal.classList.remove("hidden");
            feedbackText.focus();
        });

        closeModal.addEventListener("click", () => feedbackModal.classList.add("hidden"));

        // Close modal when clicking outside modal-content
        feedbackModal.addEventListener("click", (e) => {
            if (e.target === feedbackModal) feedbackModal.classList.add("hidden");
        });

        submitFeedback.addEventListener("click", async () => {
            const feedback = feedbackText.value.trim();
            if (!feedback) {
                alert("Veuillez écrire un commentaire.");
                return;
            }
            if (!currentImageId) {
                alert("Aucune image associée au feedback.");
                return;
            }
            try {
                const response = await fetch(SAVE_FEEDBACK_URL, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ imageId: currentImageId, feedback })
                });
                if (!response.ok) {
                    const err = await response.json().catch(() => ({ message: "Serveur non joignable" }));
                    throw new Error(err.message || "Erreur lors de l'envoi du feedback");
                }
                alert("Feedback envoyé avec succès !");
                feedbackText.value = "";
                feedbackModal.classList.add("hidden");
            } catch (err) {
                console.error("Feedback error:", err);
                alert("Erreur : " + err.message);
            }
        });
    }

    // --- Core Functions ---
    function handleFile(file) {
        if (!file.type.startsWith("image/")) {
            showError("Please upload an image file.");
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            if (imagePreview) imagePreview.src = e.target.result;
            if (imagePreviewContainer) imagePreviewContainer.classList.remove("hidden");
            if (uploadArea) uploadArea.classList.add("hidden");
            hideError();
            predict(file);
        };
        reader.readAsDataURL(file);
    }

    async function predict(file) {
        if (resultsSection) resultsSection.classList.add("hidden");
        if (loader) loader.classList.remove("hidden");
        hideError();

        const formData = new FormData();
        formData.append("file", file);

        try {
            const response = await fetch(API_URL, {
                method: "POST",
                body: formData,
            });

            if (!response.ok) {
                // Try to read JSON error, else throw status
                const errorData = await response.json().catch(() => null);
                throw new Error((errorData && errorData.message) || `HTTP error! Status: ${response.status}`);
            }

            const data = await response.json();
            displayResults(data);

            // Save prediction data to Node.js server for MongoDB storage
            await savePredictionToDB(data);
        } catch (error) {
            console.error("Prediction error:", error);
            showError(`Prediction failed: ${error.message}`);
            // hide results and feedback
            if (feedbackBtn) feedbackBtn.classList.add("hidden");
        } finally {
            if (loader) loader.classList.add("hidden");
        }
    }

    function displayResults(data) {
        if (resultImage) resultImage.src = data.processed_image_url || "";
        if (defectCount) defectCount.textContent = data.defect_count !== undefined ? data.defect_count : 0;
        if (defectList) defectList.innerHTML = "";

        if (!data.defects || data.defects.length === 0) {
            const li = document.createElement("li");
            li.textContent = "Congratulations! No defects were found.";
            defectList && defectList.appendChild(li);
        } else {
            data.defects.forEach(defect => {
                const li = document.createElement("li");
                li.innerHTML = `
                    <div class="defect-class">${escapeHtml(defect.class_name)}</div>
                    <div class="defect-confidence">Confidence: ${(defect.confidence * 100).toFixed(2)}%</div>
                    <div class="defect-box">Coordinates: [${defect.box.join(', ')}]</div>
                `;
                defectList && defectList.appendChild(li);
            });
        }

        if (resultsSection) resultsSection.classList.remove("hidden");

        // Show feedback button (if exists) and set currentImageId
        if (feedbackBtn) feedbackBtn.classList.remove("hidden");

        // Extract image id safely from processed_image_url
        if (data.processed_image_url) {
            const imageFilename = data.processed_image_url.split('/').pop() || "";
            // if filename has pred_ prefix, remove it; else use as-is
            currentImageId = imageFilename.replace(/^pred_/, "");
        } else {
            currentImageId = "";
        }
    }

    async function savePredictionToDB(data) {
        try {
            // Extract imageId from filename (remove "pred_" prefix if present)
            const imageFilename = (data.processed_image_url || "").split('/').pop() || "";
            const imageId = imageFilename.replace(/^pred_/, "");

            const savePayload = {
                imageId,
                processedImageUrl: data.processed_image_url,
                defects: (data.defects || []).map(d => ({
                    className: d.class_name,
                    confidence: d.confidence,
                    box: d.box
                })),
                defectCount: data.defect_count
            };

            const response = await fetch(SAVE_PREDICTION_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(savePayload)
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => null);
                console.error('Failed to save prediction:', (errorData && errorData.message) || response.status);
            } else {
                console.log('Prediction saved successfully.');
            }
        } catch (err) {
            console.error('Error saving prediction:', err);
        }
    }

    // small helper to avoid XSS when inserting values in innerHTML
    function escapeHtml(str) {
        if (typeof str !== 'string') return str;
        return str.replace(/[&<>"'`=\/]/g, function (s) {
            return ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;',
                '/': '&#x2F;',
                '`': '&#x60;',
                '=': '&#x3D;'
            })[s];
        });
    }

    // Try to wire dashboard button if it exists
    const dashboardBtn = document.getElementById("dashboard-btn");
    if (dashboardBtn) {
        dashboardBtn.addEventListener("click", () => {
            window.location.href = "dashboard.html";
        });
    }

    // initial UI state
    resetUI();
});
