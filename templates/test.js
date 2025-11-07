    let allPredictions = [];
    let filteredPredictions = [];
    let charts = {};

    // Load dashboard data on page load
    document.addEventListener('DOMContentLoaded', loadDashboardData);

    async function loadDashboardData() {
      try {
        showLoading();
        
        // Replace with your actual API endpoint
        const response = await fetch('http://localhost:5000/predictions'); // Adjust this URL
        
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        allPredictions = await response.json();
        filteredPredictions = [...allPredictions];
        
        console.log('Loaded predictions:', allPredictions);
        
        initializeDashboard();
        hideLoading();
        
      } catch (error) {
        console.error('Error loading data:', error);
        showError(`Failed to load data: ${error.message}. Make sure your Node.js API is running on the correct port.`);
      }
    }

    function initializeDashboard() {
      setupFilters();
      updateStats();
      createCharts();
      updateTable();
      
      document.getElementById('dashboardContent').style.display = 'block';
    }

    function setupFilters() {
      // Set up date filters with default range
      const today = new Date();
      const thirtyDaysAgo = new Date(today.getTime() - (30 * 24 * 60 * 60 * 1000));
      
      document.getElementById('dateTo').value = today.toISOString().split('T')[0];
      document.getElementById('dateFrom').value = thirtyDaysAgo.toISOString().split('T')[0];
      
      // Populate defect type filter
      const defectTypes = [...new Set(
        allPredictions.flatMap(p => p.defects.map(d => d.className))
      )];
      
      const defectFilter = document.getElementById('defectFilter');
      defectFilter.innerHTML = '<option value="">All Defect Types</option>';
      defectTypes.forEach(type => {
        const option = document.createElement('option');
        option.value = type;
        option.textContent = type.charAt(0).toUpperCase() + type.slice(1);
        defectFilter.appendChild(option);
      });
    }

    function applyFilters() {
      const dateFrom = new Date(document.getElementById('dateFrom').value);
      const dateTo = new Date(document.getElementById('dateTo').value);
      const defectType = document.getElementById('defectFilter').value;
      const minConfidence = parseFloat(document.getElementById('confidenceFilter').value);
      
      filteredPredictions = allPredictions.filter(prediction => {
        const predDate = new Date(prediction.createdAt);
        
        // Date filter
        if (dateFrom && predDate < dateFrom) return false;
        if (dateTo && predDate > dateTo) return false;
        
        // Defect type filter
        if (defectType && !prediction.defects.some(d => d.className === defectType)) return false;
        
        // Confidence filter
        const avgConfidence = prediction.defects.reduce((sum, d) => sum + d.confidence, 0) / prediction.defects.length;
        if (avgConfidence < minConfidence) return false;
        
        return true;
      });
      
      updateStats();
      updateCharts();
      updateTable();
    }

    function updateStats() {
      const totalPredictions = filteredPredictions.length;
      const totalDefects = filteredPredictions.reduce((sum, p) => sum + p.defectCount, 0);
      const avgDefectsPerImage = totalPredictions > 0 ? (totalDefects / totalPredictions).toFixed(1) : 0;
      const avgConfidence = filteredPredictions.length > 0 ? 
        (filteredPredictions.reduce((sum, p) => {
          const predAvg = p.defects.reduce((defSum, d) => defSum + d.confidence, 0) / p.defects.length;
          return sum + predAvg;
        }, 0) / filteredPredictions.length * 100).toFixed(1) : 0;

      const defectTypes = new Set(filteredPredictions.flatMap(p => p.defects.map(d => d.className))).size;
      
      const recentPredictions = filteredPredictions.filter(p => {
        const predDate = new Date(p.createdAt);
        const weekAgo = new Date(Date.now() - (7 * 24 * 60 * 60 * 1000));
        return predDate >= weekAgo;
      }).length;

      const statsHTML = `
        <div class="stat-card">
          <div class="stat-icon">📊</div>
          <div class="stat-value">${totalPredictions}</div>
          <div class="stat-label">Total Predictions</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">⚠️</div>
          <div class="stat-value">${totalDefects}</div>
          <div class="stat-label">Total Defects</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">📈</div>
          <div class="stat-value">${avgDefectsPerImage}</div>
          <div class="stat-label">Avg Defects/Image</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">🎯</div>
          <div class="stat-value">${avgConfidence}%</div>
          <div class="stat-label">Avg Confidence</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">🔍</div>
          <div class="stat-value">${defectTypes}</div>
          <div class="stat-label">Defect Types</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon">📅</div>
          <div class="stat-value">${recentPredictions}</div>
          <div class="stat-label">This Week</div>
        </div>
      `;
      
      document.getElementById('statsGrid').innerHTML = statsHTML;
    }

    function createCharts() {
      createDefectTypeChart();
      createTimeSeriesChart();
      createConfidenceChart();
      createDailyRateChart();
      createScatterChart();
    }

    function updateCharts() {
      Object.values(charts).forEach(chart => chart.destroy());
      charts = {};
      createCharts();
    }

    function createDefectTypeChart() {
      const defectCounts = {};
      filteredPredictions.forEach(p => {
        p.defects.forEach(d => {
          defectCounts[d.className] = (defectCounts[d.className] || 0) + 1;
        });
      });

      const ctx = document.getElementById('defectTypeChart').getContext('2d');
      charts.defectType = new Chart(ctx, {
        type: 'doughnut',
        data: {
          labels: Object.keys(defectCounts),
          datasets: [{
            data: Object.values(defectCounts),
            backgroundColor: [
              '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', 
              '#9966FF', '#FF9F40', '#FF6384', '#C9CBCF'
            ],
            borderWidth: 0
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'bottom'
            }
          }
        }
      });
    }

    function createTimeSeriesChart() {
      const dailyData = {};
      filteredPredictions.forEach(p => {
        const date = new Date(p.createdAt).toISOString().split('T')[0];
        dailyData[date] = (dailyData[date] || 0) + p.defectCount;
      });

      const sortedDates = Object.keys(dailyData).sort();
      
      const ctx = document.getElementById('timeSeriesChart').getContext('2d');
      charts.timeSeries = new Chart(ctx, {
        type: 'line',
        data: {
          labels: sortedDates,
          datasets: [{
            label: 'Defects per Day',
            data: sortedDates.map(date => dailyData[date]),
            borderColor: '#36A2EB',
            backgroundColor: 'rgba(54, 162, 235, 0.1)',
            tension: 0.4,
            fill: true
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: {
              beginAtZero: true
            }
          }
        }
      });
    }

    function createConfidenceChart() {
      const confidenceRanges = {
        '0-20%': 0, '20-40%': 0, '40-60%': 0, 
        '60-80%': 0, '80-100%': 0
      };

      filteredPredictions.forEach(p => {
        p.defects.forEach(d => {
          const conf = d.confidence * 100;
          if (conf < 20) confidenceRanges['0-20%']++;
          else if (conf < 40) confidenceRanges['20-40%']++;
          else if (conf < 60) confidenceRanges['40-60%']++;
          else if (conf < 80) confidenceRanges['60-80%']++;
          else confidenceRanges['80-100%']++;
        });
      });

      const ctx = document.getElementById('confidenceChart').getContext('2d');
      charts.confidence = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: Object.keys(confidenceRanges),
          datasets: [{
            label: 'Number of Detections',
            data: Object.values(confidenceRanges),
            backgroundColor: [
              '#FF6384', '#FF9F40', '#FFCE56', '#4BC0C0', '#36A2EB'
            ]
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: {
              beginAtZero: true
            }
          }
        }
      });
    }

    function createDailyRateChart() {
      const dailyPredictions = {};
      filteredPredictions.forEach(p => {
        const date = new Date(p.createdAt).toISOString().split('T')[0];
        dailyPredictions[date] = (dailyPredictions[date] || 0) + 1;
      });

      const sortedDates = Object.keys(dailyPredictions).sort();
      
      const ctx = document.getElementById('dailyRateChart').getContext('2d');
      charts.dailyRate = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: sortedDates,
          datasets: [{
            label: 'Predictions per Day',
            data: sortedDates.map(date => dailyPredictions[date]),
            backgroundColor: '#4BC0C0'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            y: {
              beginAtZero: true
            }
          }
        }
      });
    }

    function createScatterChart() {
      const scatterData = filteredPredictions.map(p => {
        const avgConfidence = p.defects.reduce((sum, d) => sum + d.confidence, 0) / p.defects.length;
        return {
          x: avgConfidence * 100,
          y: p.defectCount
        };
      });

      const ctx = document.getElementById('scatterChart').getContext('2d');
      charts.scatter = new Chart(ctx, {
        type: 'scatter',
        data: {
          datasets: [{
            label: 'Confidence vs Defect Count',
            data: scatterData,
            backgroundColor: '#FF6384',
            borderColor: '#FF6384'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            x: {
              title: {
                display: true,
                text: 'Average Confidence (%)'
              }
            },
            y: {
              title: {
                display: true,
                text: 'Defect Count'
              },
              beginAtZero: true
            }
          }
        }
      });
    }

    function updateTable() {
      const tbody = document.getElementById('tableBody');
      const recentPredictions = filteredPredictions
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 20);

      tbody.innerHTML = recentPredictions.map(p => {
        const avgConfidence = (p.defects.reduce((sum, d) => sum + d.confidence, 0) / p.defects.length * 100).toFixed(1);
        const defectTypes = [...new Set(p.defects.map(d => d.className))];
        const date = new Date(p.createdAt).toLocaleDateString();
        
        return `
          <tr>
            <td>${p.imageId}</td>
            <td>${date}</td>
            <td>${p.defectCount}</td>
            <td>
              ${defectTypes.map(type => 
                `<span class="defect-badge defect-${type}">${type}</span>`
              ).join(' ')}
            </td>
            <td>
              <div class="confidence-bar">
                <div class="confidence-fill" style="width: ${avgConfidence}%"></div>
              </div>
              ${avgConfidence}%
            </td>
            <td>${p.defectCount > 0 ? '❌ FAIL' : '✅ PASS'}</td>
          </tr>
        `;
      }).join('');
    }

    function showLoading() {
      document.getElementById('loadingContainer').style.display = 'flex';
      document.getElementById('dashboardContent').style.display = 'none';
      document.getElementById('errorContainer').style.display = 'none';
    }

    function hideLoading() {
      document.getElementById('loadingContainer').style.display = 'none';
    }

    function showError(message) {
      document.getElementById('loadingContainer').style.display = 'none';
      document.getElementById('dashboardContent').style.display = 'none';
      document.getElementById('errorContainer').style.display = 'block';
      document.getElementById('errorMessage').textContent = message;
    }

    // Update confidence filter display
    document.getElementById('confidenceFilter').addEventListener('input', function() {
      const value = (this.value * 100).toFixed(0);
      this.nextElementSibling?.remove();
      const label = document.createElement('span');
      label.textContent = `${value}%`;
      label.style.fontSize = '0.8rem';
      label.style.color = '#7f8c8d';
      this.parentNode.appendChild(label);
    });