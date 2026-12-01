HoloMotion-2 project homepage

Static project page for /robot_lab/holomotion_2/.
No build step or backend service is required. Keep index.html, styles.css,
app.js and assets/ together. All page resources use relative paths.

The page includes the technical report, method figure, benchmark tables,
spatial/temporal sparse-control results, six real-world demonstration videos
and one high-definition sparse-control simulation video.

The opening simulation video is an independent player. Demonstration
thumbnails control only #demos #viewer video; they never replace the opening
video. Background robots in the applicable demonstration videos are blurred.
MP4 videos use H.264 with faststart for browser playback and seeking.

Publish using a static host with HTTP byte-range support for video seeking.
Technical report: assets/technical-report.pdf.

For updates, keep the report, method figure and benchmark tables consistent.
styles.css contains the page styles; app.js controls demonstration selection,
result rails and the fixed/mixed temporal-result tabs.
