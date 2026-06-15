import fs from 'fs';
import path from 'path';

const distDir = path.resolve('dist');
const clientDir = path.join(distDir, 'client');

// 1. Copy client files to dist root
if (fs.existsSync(clientDir)) {
  fs.cpSync(clientDir, distDir, { recursive: true });
  console.log('Successfully copied client files to dist root.');
}
// 1.5 Write dist/_worker.js proxy dynamically
const workerPath = path.join(distDir, '_worker.js');
const workerContent = `import server from './server/index.js';
export default server;
`;
fs.writeFileSync(workerPath, workerContent, 'utf8');
console.log('Successfully generated _worker.js at dist root.');
// 2. Update dist/_routes.json
const routesPath = path.join(distDir, '_routes.json');
if (fs.existsSync(routesPath)) {
  try {
    const routes = JSON.parse(fs.readFileSync(routesPath, 'utf8'));
    
    // Add custom excludes for our root static files
    const customExcludes = [
      '/',
      '/index.html',
      '/_headers',
      '/_worker.js',
      '/icon-192.png',
      '/icon-512.png',
      '/manifest.json',
      '/preview.jpg',
      '/sw.js',
      '/assets/*'
    ];

    routes.exclude = routes.exclude || [];
    
    customExcludes.forEach(route => {
      if (!routes.exclude.includes(route)) {
        routes.exclude.push(route);
      }
    });

    fs.writeFileSync(routesPath, JSON.stringify(routes, null, 2), 'utf8');
    console.log('Successfully updated _routes.json with custom excludes.');
  } catch (error) {
    console.error('Error updating _routes.json:', error);
  }
}
