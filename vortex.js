(() => {
  const journey = document.querySelector('.journey');
  const stage = journey.querySelector('.stage');
  const art = stage.querySelector('.art');
  const images = [...art.querySelectorAll('img')];
  const pause = stage.querySelector('.motion');
  const intro = stage.querySelector('.introduction');
  const explore = stage.querySelector('.explore');
  const state = { ring: 0, wall: 0, enter: 1 };
  const cursor = { x: 0, y: 0 };
  const follow = { x: 0, y: 0 };
  const turn = Math.PI * 2;
  const rad = Math.PI / 180;
  const mix = (a, b, t) => a + (b - a) * t;
  let width, height, portrait, distance, scene, timeline, entrance;
  let paused = false, visible = true, frame = 0, lastTime = 0, time = 0;

  // Centre x/y as a fraction of the stage, width and in-plane rotation.
  // Each portrait arrangement leaves the central type and navigation clear.
  const wide = [
    [.225,.23,.108,-16], [.454,.118,.065,10], [.681,.142,.088,14],
    [.93,.413,.145,-12], [.81,.76,.123,15], [.648,.851,.075,-13],
    [.302,.842,.091,11], [.135,.712,.119,-12], [.041,.36,.105,15]
  ];
  const tall = [
    [.195,.24,.22,-15], [.465,.167,.132,10], [.812,.204,.202,15],
    [1.012,.467,.154,-13], [.813,.75,.231,13], [.598,.85,.135,-11],
    [.30,.818,.181,10], [.054,.69,.141,-11], [.025,.398,.127,15]
  ];

  // The CSS path and WebGL path share all keyframes. The focal length is in
  // CSS pixels, so switching renderers never changes projected card sizes.
  function createScene() {
    if (!window.THREE || (location.protocol === 'file:' && !images[0].src.startsWith('data:'))) return null;
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('webgl2', {
      alpha: true, antialias: true, powerPreference: 'low-power'
    });
    if (!context) return null;
    const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true });
    const world = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera();
    const geometry = new THREE.PlaneGeometry();
    const cards = images.map(image => {
      // One transparent margin for the soft shadow, painted only at upload.
      const textureCanvas = document.createElement('canvas');
      const pad = 74;
      textureCanvas.width = image.naturalWidth + pad * 2;
      textureCanvas.height = image.naturalHeight + pad * 2;
      const paint = textureCanvas.getContext('2d');
      paint.shadowColor = 'rgba(31, 14, 33, .27)';
      paint.shadowBlur = 34;
      paint.shadowOffsetY = 21;
      paint.drawImage(image, pad, pad);
      const texture = new THREE.CanvasTexture(textureCanvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      const material = new THREE.MeshBasicMaterial({
        map: texture, transparent: true, depthWrite: false, side: THREE.DoubleSide
      });
      material.forceSinglePass = true;
      const plane = new THREE.Mesh(geometry, material);
      plane.userData.width = textureCanvas.width / image.naturalWidth;
      plane.userData.height = textureCanvas.height / image.naturalWidth;
      world.add(plane);
      return plane;
    });
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault();
      scene = null;
      art.classList.add('css-scene');
      canvas.hidden = true;
      invalidate();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      scene = display;
      canvas.hidden = false;
      art.classList.remove('css-scene');
      resize();
    });
    const display = {
      resize() {
        const ratio = Math.min(devicePixelRatio, portrait ? 1.4 : 1.6, Math.sqrt(2800000 / (width * height)));
        renderer.setPixelRatio(ratio);
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.fov = 2 * Math.atan(height / (2 * distance)) / rad;
        camera.position.z = distance;
        camera.far = distance * 4;
        camera.updateProjectionMatrix();
      },
      place(index, x, y, z, size, rx, ry, rz) {
        const plane = cards[index];
        plane.position.set(x, -y, z);
        plane.rotation.set(-rx, ry, -rz);
        plane.scale.set(size * plane.userData.width, size * plane.userData.height, 1);
      },
      draw() { renderer.render(world, camera); }
    };
    art.append(canvas);
    return display;
  }

  function place(index, x, y, z, size, rx, ry, rz) {
    if (scene) {
      scene.place(index, x, y, z, size, rx, ry, rz);
      return;
    }
    const image = images[index];
    const factor = size / 240;
    image.style.zIndex = String(Math.round(z + distance));
    image.style.transform = 'translate(-50%, -50%) translate(' + width / 2 + 'px,' + height / 2 +
      'px) perspective(' + distance + 'px) translate3d(' + x + 'px,' + y + 'px,' + z +
      'px) rotateX(' + rx + 'rad) rotateY(' + ry + 'rad) rotateZ(' + rz + 'rad) scale(' + factor + ')';
  }

  function arrangeCard(index, layout) {
    const [u, v, portion, angle] = layout;
    const phase = index * turn / images.length;
    const depth = Math.sin(phase * 2 + 1.9);
    const drift = reducedMotion.matches ? 0 : Math.sin(time * .54 + phase * 2);
    const flight = 1 - state.enter;
    const twist = flight * 1.65 + drift * .027;
    const startX = (u - .5) * width;
    const startY = (v - .5) * height;
    const zoom = 1 + flight * .85 - .105 * depth - .016 * drift;
    const scale = Math.min(width, height * (portrait ? .57 : 1.66));
    const parallax = (portrait ? 4 : 9) + (portrait ? 2 : 7) * depth;
    const spread = 1 - flight * .62;
    const x = (startX * Math.cos(twist) - startY * Math.sin(twist)) * spread;
    const y = (startY * Math.cos(twist) + startX * Math.sin(twist)) * spread;

    // A tilted orbit with far and near cards, then a continuous move to a wall.
    const orbit = phase - 2.35 + state.ring * 1.72 + .38 * Math.sin(time * .3);
    const radius = Math.min(width * .33, height * .317);
    // Interpolate polar angles so the prints sweep around the name instead
    // of cutting across it on a straight line when the scroll reverses.
    const fromX = x + follow.x * parallax;
    const fromY = y + follow.y * parallax;
    const startAngle = Math.atan2(fromY, fromX);
    const delta = orbit - startAngle;
    const travel = startAngle + Math.atan2(Math.sin(delta), Math.cos(delta)) * state.ring;
    const outerRadius = Math.hypot(fromX, fromY);
    const arcX = Math.cos(travel) * mix(outerRadius, radius * (portrait ? 1 : 1.31), state.ring);
    const arcY = Math.sin(travel) * mix(outerRadius, radius * (portrait ? 1.16 : .82), state.ring);
    const ringZ = radius * .79 * Math.sin(orbit + .48);
    const side = Math.min(width * (portrait ? .214 : .147), height * (portrait ? .094 : .177));
    const yaw = (portrait ? -9 : -23) * rad;
    const roll = (portrait ? -6 : -11) * rad;
    const column = (index % 3 - 1) * side * 1.085;
    const row = (Math.floor(index / 3) - 1) * side * 1.46;
    const gridX = column * Math.cos(roll) - row * Math.sin(roll);
    const gridY = column * Math.sin(roll) + row * Math.cos(roll);
    const wallX = gridX * Math.cos(yaw) - (portrait ? 0 : width * .237);
    const wallY = gridY - (portrait ? height * .236 : 0);
    const wallZ = -gridX * Math.sin(yaw);
    function keyed(start, ring, wall) {
      return mix(mix(start, ring, state.ring), wall, state.wall);
    }
    place(index,
      mix(arcX, wallX, state.wall),
      mix(arcY, wallY, state.wall),
      keyed(distance * (1 - zoom), ringZ, wallZ),
      keyed(portion * scale * (1 - .105 * depth), radius * .54, side),
      keyed(.12 * depth + follow.y * .08, -.3 * Math.sin(orbit), 0),
      keyed(.19 * Math.cos(phase) - follow.x * .12 + flight, -.8 * Math.cos(orbit), yaw),
      keyed(angle * rad + drift * .048 + flight, .24 * Math.sin(orbit * 2), roll)
    );
  }

  function invalidate() {
    if (!frame && visible && !document.hidden && !dialog.open) frame = requestAnimationFrame(render);
  }
  function render(now) {
    frame = 0;
    if (!visible || document.hidden || dialog.open) return;
    const animate = !paused && !reducedMotion.matches && state.wall < 1;
    if (animate && now - lastTime < 1000 / 32 && !ScrollTrigger.isScrolling()) {
      invalidate();
      return;
    }
    if (animate) {
      time += Math.min(.05, (now - lastTime) / 1000);
      follow.x = mix(follow.x, cursor.x, .085);
      follow.y = mix(follow.y, cursor.y, .085);
    }
    lastTime = now;
    (portrait ? tall : wide).forEach((layout, index) => arrangeCard(index, layout));
    scene?.draw();
    if (animate) invalidate();
  }
  function resize() {
    width = art.clientWidth;
    height = art.clientHeight;
    distance = height * 1.34;
    portrait = width <= height;
    scene?.resize();
    invalidate();
  }
  function trackScroll() {
    timeline?.scrollTrigger.kill();
    timeline?.revert();
    Object.assign(state, { ring: 0, wall: 0 });
    intro.inert = !reducedMotion.matches;
    explore.inert = false;
    if (reducedMotion.matches) {
      time = follow.x = follow.y = 0;
      entrance?.kill();
      state.enter = 1;
      invalidate();
      return;
    }
    timeline = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: journey, start: 'top top', end: 'bottom bottom', scrub: true },
      onUpdate() {
        intro.inert = state.wall < .8;
        explore.inert = state.ring > .18;
        invalidate();
      }
    });
    timeline.to('.signature', { autoAlpha: 0, scale: .78, yPercent: -7, duration: .18 }, 0)
      .to(explore, { autoAlpha: 0, duration: .08 }, 0)
      .to(state, { ring: 1, duration: .42, ease: 'power1.inOut' }, 0)
      .to(state, { wall: 1, duration: .46, ease: 'power2.inOut' }, .47)
      .to('.mesh', { opacity: .47, duration: .5 }, .47)
      .fromTo(intro, { autoAlpha: 0, y: 50 }, { autoAlpha: 1, y: 0, duration: .22, ease: 'power2.out' }, .78);
  }

  pause.addEventListener('click', () => {
    paused = !paused;
    pause.classList.toggle('paused', paused);
    pause.title = paused ? 'Resume motion' : 'Pause motion';
    pause.setAttribute('aria-label', pause.title);
    if (paused) entrance?.progress(1);
    invalidate();
  });
  stage.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || paused) return;
    cursor.x = event.clientX / width * 2 - 1;
    cursor.y = event.clientY / height * 2 - 1;
  });
  stage.addEventListener('pointerleave', () => { cursor.x = cursor.y = 0; });
  document.addEventListener('visibilitychange', invalidate);
  dialog.addEventListener('close', invalidate);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    invalidate();
  }).observe(stage);
  new ResizeObserver(resize).observe(art);
  resize();
  art.classList.add('css-scene');
  gsap.registerPlugin(ScrollTrigger);
  trackScroll();
  reducedMotion.addEventListener('change', trackScroll);
  if (!reducedMotion.matches && window.scrollY === 0) {
    entrance = gsap.fromTo(state, { enter: 0 }, { enter: 1, duration: 1.65, ease: 'power3.out', onUpdate: invalidate });
  }
  Promise.all(images.map(image => image.decode())).then(() => {
    if (reducedMotion.matches) return;
    scene = createScene();
    if (!scene) return;
    art.classList.remove('css-scene');
    resize();
  }).catch(error => {
    console.warn("Using CSS artwork rendering.", error);
    art.classList.add('css-scene');
    invalidate();
  });
})();
