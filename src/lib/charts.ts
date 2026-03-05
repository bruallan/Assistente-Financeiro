import QuickChart from 'quickchart-js';

export async function generatePieChart(data: { label: string; value: number }[], title: string) {
  const chart = new QuickChart();
  chart.setConfig({
    type: 'pie',
    data: {
      labels: data.map(d => d.label),
      datasets: [{
        data: data.map(d => d.value),
        backgroundColor: [
          '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', '#9966FF', '#FF9F40'
        ]
      }]
    },
    options: {
      title: {
        display: true,
        text: title,
        fontSize: 20,
        fontColor: 'white'
      },
      legend: {
        labels: {
          fontColor: 'white',
          fontSize: 14
        }
      }
    }
  });
  chart.setBackgroundColor('#1e1e1e');
  chart.setWidth(500);
  chart.setHeight(300);
  
  return chart.getUrl();
}
