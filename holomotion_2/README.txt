HoloMotion-2 project homepage

Static project page for /robot_lab/holomotion_2/.
No build step or backend service is required. Keep index.html, styles.css,
app.js and assets/ together. All page resources use relative paths.

The page contains the technical report, method figure, benchmark tables,
spatial/temporal sparse-control results, and six real-world demonstration
videos. Only one video player is created; the thumbnail selector changes its
source. MP4 videos use H.264 for browser compatibility.

For publication, use a static host with HTTP byte-range support for video
seeking. Technical report: assets/technical-report.pdf.

For updates, keep the report, method figure and benchmark tables consistent.
styles.css contains the page styles; app.js controls video selection, result
rails and the fixed/mixed temporal-result tabs.
