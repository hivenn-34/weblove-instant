const fs = require('fs');
const html = `<script 
src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>
<script 
src="https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js"></script>
<script 
src="https://cdnjs.cloudflare.com/ajax/libs/tween.js/18.6.4/tween.umd.js"></script>`;

const result = html.replace(/<script\s+src="https?:\/\/[^"]*">\s*<\/script>\s*/g, 'REPLACED\n');
console.log(result);
