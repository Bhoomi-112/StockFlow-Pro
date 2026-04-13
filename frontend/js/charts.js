// --- E-Commerce Inventory Management - Chart.js Configuration ---

/**
 * Creates a configuration object for a Chart.js instance with the dark theme.
 * @param {'bar'|'line'|'doughnut'} type - The type of chart.
 * @param {string[]} labels - The labels for the X-axis or doughnut segments.
 * @param {number[]} data - The data points for the chart.
 * @param {string} label - The label for the dataset.
 * @param {object} [extraOptions={}] - Additional Chart.js options to merge into the base config.
 * @returns {object} - A Chart.js configuration object.
 */
function getChartConfig(type, labels, data, label, extraOptions = {}) {
    const baseConfig = {
        type: type,
        data: {
            labels: labels,
            datasets: [{
                label: label,
                data: data,
                backgroundColor: type === 'doughnut' 
                    ? ['#6C63FF', '#00C896', '#FF4757', '#FFB830', '#4bc0c0', '#9966ff', '#ff9f40']
                    : 'rgba(108, 99, 255, 0.6)',
                borderColor: type === 'doughnut' ? '#161616' : '#6C63FF',
                borderWidth: type === 'doughnut' ? 2 : 1,
                tension: type === 'line' ? 0.25 : 0,
                fill: false,
                spanGaps: true,
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            aspectRatio: type === 'line' ? 2.2 : 1.6,
            plugins: {
                legend: {
                    position: type === 'doughnut' ? 'bottom' : 'top',
                    labels: {
                        color: '#e0e0e0',
                        font: {
                            family: "'Inter', sans-serif"
                        }
                    }
                },
                tooltip: {
                    backgroundColor: '#0d0d0d',
                    titleColor: '#ffffff',
                    bodyColor: '#e0e0e0',
                    borderColor: '#2a2a2a',
                    borderWidth: 1,
                }
            },
            scales: (type === 'bar' || type === 'line') ? {
                y: {
                    beginAtZero: true,
                    grid: {
                        color: '#2a2a2a'
                    },
                    ticks: {
                        color: '#888',
                        font: {
                            family: "'JetBrains Mono', monospace"
                        }
                    }
                },
                x: {
                    grid: {
                        display: false
                    },
                    ticks: {
                        color: '#888',
                        font: {
                            family: "'Inter', sans-serif"
                        }
                    }
                }
            } : {},
            elements: {
                line: {
                    cubicInterpolationMode: 'monotone',
                }
            },
            ...extraOptions
        }
    };

    return baseConfig;
}
