// Demo handler: pretend to generate a report.
module.exports = async function generateReport(payload) {
  const { reportType } = payload || {};
  await new Promise((resolve) => setTimeout(resolve, 1200));

  // Randomly fail ~15% of the time to demonstrate the retry mechanism
  if (Math.random() < 0.15) {
    throw new Error(`Failed to generate ${reportType || 'unknown'} report: data source timeout`);
  }

  return { reportType: reportType || 'summary', generatedAt: new Date().toISOString(), pages: 4 };
};
