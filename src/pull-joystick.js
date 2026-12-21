import * as THREE from 'three';
import { aimDotHeight, aimPowerHue } from './aim-prediction.js';

export function joystickRadius(width, height) {
  return Math.round(THREE.MathUtils.clamp(Math.min(width, height) * .235, 44, 94));
}

// Measure entirely in CSS pixels. Adjusting distance along a ray cannot
// change its direction; rotating at a fixed radius cannot change its power.
export function measurePull(center, x, y, radius) {
  const dx = x - center.x, dy = y - center.y;
  const distance = Math.hypot(dx, dy);
  const unitX = distance > 0 ? dx / distance : 0;
  const unitY = distance > 0 ? dy / distance : 0;
  const reach = Math.min(1, distance / radius);
  const deadZone = Math.max(3, radius * .055);
  return { unitX, unitY, reach, power: distance >= deadZone ? reach : 0 };
}

const projected = new THREE.Vector3();
const hit = new THREE.Vector3();
const pointer = new THREE.Vector2();
const ray = new THREE.Raycaster();
const guidePlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -aimDotHeight);

// A perspective projection maps a line on the guide plane to another line
// on screen. Unproject a short opposite-pull ray from the actual launch point,
// so the displayed incoming dots align even with a displaced ghost/shooter.
export function shotFromPull(camera, width, height, candidate, pull) {
  if (!candidate || !pull?.power || !width || !height) return null;
  projected.set(candidate.x, aimDotHeight, candidate.z).project(camera);
  const probe = Math.min(width, height) * .08;
  pointer.set(projected.x - pull.unitX * probe * 2 / width,
    projected.y + pull.unitY * probe * 2 / height);
  ray.setFromCamera(pointer, camera);
  if (!ray.ray.intersectPlane(guidePlane, hit)) return null;
  const dx = hit.x - candidate.x, dz = hit.z - candidate.z;
  const length = Math.hypot(dx, dz);
  return length > 0 ? { dx: dx / length, dz: dz / length, power: pull.power } : null;
}

export const pullColor = power => `hsl(${aimPowerHue(power) * 360} 96% 55%)`;

export function createPullJoystick() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'pull-joystick');
  svg.setAttribute('viewBox', '-120 -120 240 240');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('hidden', '');
  svg.innerHTML = `
    <circle class="pull-joystick-disc" r="100"/>
    <circle class="pull-joystick-rim" r="100"/>
    <circle class="pull-joystick-track" r="94"/>
    <circle class="pull-joystick-arc" r="94" pathLength="100" transform="rotate(-90)" stroke-dasharray="0 100"/>
    <line class="pull-joystick-stem" x1="0" y1="0" x2="0" y2="0"/>
    <circle class="pull-joystick-origin" r="5.5"/>
    <circle class="pull-joystick-center" r="1.7"/>
    <g class="pull-joystick-thumb"><circle r="12"/><circle r="3"/></g>`;
  document.body.append(svg);

  const stem = svg.querySelector('.pull-joystick-stem');
  const thumb = svg.querySelector('.pull-joystick-thumb');
  const arc = svg.querySelector('.pull-joystick-arc');
  let fade = null;
  const update = pull => {
    const x = pull.unitX * pull.reach * 100, y = pull.unitY * pull.reach * 100;
    stem.setAttribute('x2', x);
    stem.setAttribute('y2', y);
    thumb.setAttribute('transform', `translate(${x} ${y})`);
    arc.setAttribute('stroke-dasharray', `${pull.power * 100} 100`);
    svg.style.setProperty('--pull-color', pull.power > 0 ? pullColor(pull.power) : '#cce7ef');
    svg.classList.toggle('has-power', pull.power > 0);
  };
  return {
    show(center, radius) {
      svg.style.left = `${center.x}px`;
      svg.style.top = `${center.y}px`;
      svg.style.width = svg.style.height = `${radius * 2.4}px`;
      update(measurePull(center, center.x, center.y, radius));
      svg.removeAttribute('hidden');
      // One timeline per press. Steering only updates the inner graphics;
      // explicit cancellation also makes rapid release/re-press start at zero.
      fade?.cancel();
      fade = svg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 650, easing: 'linear', fill: 'both' });
    },
    update,
    hide() {
      svg.setAttribute('hidden', '');
      fade?.cancel();
      fade = null;
    },
  };
}
