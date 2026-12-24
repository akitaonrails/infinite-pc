import * as THREE from 'three';
import { canvasTexture, fillRect } from './textures.js';

export function placeholderTexture({ name, phosphor }) {
    return canvasTexture(480, 360, (ctx, width, height) => {
        fillRect(ctx, '#101813', 0, 0, width, height);
        ctx.fillStyle = phosphor === 'amber' ? '#ffb52e' : '#a2c484';
        ctx.font = '40px VT323,monospace';
        ctx.fillText(name, 28, 58, width - 56);
        ctx.fillText('_', 28, 100);
    });
}

function averageColor(image) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(image, 0, 0, 1, 1);
    const [red, green, blue] = ctx.getImageData(0, 0, 1, 1).data;
    return new THREE.Color().setRGB(red / 255, green / 255, blue / 255, THREE.SRGBColorSpace);
}

export function loadPreview(station, onLoad) {
    station.glow = new THREE.Color('#1c2a20');
    if (!station.exhibit.preview) return;
    new THREE.TextureLoader().load(station.exhibit.preview, texture => {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 8;
        station.screenMesh.material.map.dispose();
        station.screenMesh.material.map = texture;
        station.glow = averageColor(texture.image);
        onLoad();
    });
}
