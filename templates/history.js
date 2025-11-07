document.addEventListener("DOMContentLoaded", async () => {
  const tableBody = document.getElementById("tableBody");

  try {
    const response = await fetch("http://localhost:5000/predictions"); // Adjust path if needed
    const predictions = await response.json();

    if (!Array.isArray(predictions)) {
      console.error("Invalid data format:", predictions);
      return;
    }

    tableBody.innerHTML = ""; // Clear any previous rows

    predictions.forEach(pred => {
      const row = document.createElement("tr");

      const imageId = pred.imageId || "N/A";
      const date = new Date(pred.createdAt).toLocaleString();
      const defectCount = pred.defectCount || 0;

      const defectTypes = Array.isArray(pred.defects) && pred.defects.length > 0
        ? pred.defects[0].className
        : "None";

      const avgConfidence = Array.isArray(pred.defects) && pred.defects.length > 0
        ? pred.defects.reduce((sum, d) => sum + d.confidence, 0) / pred.defects.length
        : 0;

      const confidencePercent = (avgConfidence * 100).toFixed(2); // Keep 2 decimal places

      const confidenceBar = `
        <div class="confidence-bar">
          <div class="confidence-fill" style="width: ${confidencePercent}%"></div>
        </div>
        <div style="font-size: 12px; margin-top: 2px;">${confidencePercent}%</div>
      `;

      const status = defectCount > 0 ? "Defects Found" : "No Defects";

      row.innerHTML = `
        <td>${imageId}</td>
        <td>${date}</td>
        <td>${defectCount}</td>
        <td>${defectTypes}</td>
        <td>${confidenceBar}</td>
        <td>${status}</td>
      `;

      tableBody.appendChild(row);
    });
  } catch (error) {
    console.error("Failed to fetch defect history:", error);
  }
});
