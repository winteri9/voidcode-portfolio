/*
 * <motion-switch>Движение</motion-switch>
 * Read element.checked on setup, then listen for a bubbling 'change'.
 * The system preference is followed until the visitor chooses a setting.
 * No global CSS, network activity, storage or continuous rendering.
 */
(() => {
  if (customElements.get('motion-switch')) return;
  const clamp = x => Math.min(1, Math.max(0, x));
  const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x));

  class MotionSwitch extends HTMLElement {
    #media = matchMedia('(prefers-reduced-motion: reduce)');
    #button;
    #canvas;
    #ctx;
    #override = null;
    #pointer = null;
    #x = 0;
    #v = 0;
    #pressure = 0;
    #pv = 0;
    #releaseAt = 0;
    #raf = 0;
    #time = 0;
    #scale = 0;
    #maps = [];
    #image;
    #observer = new ResizeObserver(() => this.#draw());

    constructor() {
      super();
      this.attachShadow({ mode: 'open' }).innerHTML = `
        <style>
          :host {display:inline-flex; vertical-align:middle}
          button {all:unset;display:inline-flex;align-items:center;gap:8px;
            min-block-size:48px;box-sizing:border-box;cursor:pointer;
            user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent;
            touch-action:pan-y;border-radius:6px;direction:ltr}
          button:disabled{cursor:default;opacity:.78}
          button:focus-visible {outline:2px solid currentColor;outline-offset:3px}
          canvas {width:76px;height:48px;display:block}
          @media (forced-colors:active) {
            canvas {display:none}
            button::after {content:'○';font-size:22px}
            button[aria-checked=true]::after {content:'●';color:Highlight}
          }
        </style>
        <button type="button" role="switch" aria-checked="false">
          <slot>Движение</slot><canvas aria-hidden="true"></canvas>
        </button>`;
      this.#button = this.shadowRoot.querySelector('button');
      this.#canvas = this.shadowRoot.querySelector('canvas');
      this.#ctx = this.#canvas.getContext('2d');
      this.#button.addEventListener('click', e => {
        // Pointer activation is handled on release. Keyboard and AT send click with detail=0.
        if (e.detail === 0) this.#choose(!this.checked);
      });
      this.#button.addEventListener('keydown', e => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          this.#choose(e.key === 'ArrowRight');
        } else if (e.key === 'Escape' && this.#pointer) {
          e.preventDefault();
          this.#cancel();
        }
      });
      this.#button.addEventListener('pointerdown', e => {
        if (this.#button.disabled || e.button !== 0 || !e.isPrimary || this.#pointer) return;
        this.#button.setPointerCapture(e.pointerId);
        const box = this.#canvas.getBoundingClientRect();
        this.#pointer = {id:e.pointerId, start:e.clientX, x:this.#x,
          width:Math.max(1, box.width*26/76), inTrack:e.clientX >= box.left && e.clientX <= box.right,
          drag:false, goal:this.#x};
        this.#releaseAt = performance.now() + 115;
        this.#schedule();
      });
      this.#button.addEventListener('pointermove', e => {
        const p = this.#pointer;
        if (p?.id !== e.pointerId || !p.inTrack) return;
        const delta = e.clientX - p.start;
        if (Math.abs(delta) >= 4) p.drag = true;
        if (!p.drag) return;
        p.goal = clamp(p.x + delta/p.width);
        this.#schedule();
      });
      this.#button.addEventListener('pointerup', e => {
        const p = this.#pointer;
        if (p?.id !== e.pointerId) return;
        const b = this.#button.getBoundingClientRect();
        if (e.clientY < b.top || e.clientY > b.bottom ||
            (!p.drag && (e.clientX < b.left || e.clientX > b.right))) {
          this.#cancel();
          return;
        }
        this.#pointer = null;
        this.#choose(p.drag ? p.goal >= .5 : !this.checked);
      });
      this.#button.addEventListener('lostpointercapture', e => {
        if (this.#pointer?.id === e.pointerId) this.#cancel();
      });
    }
    static get observedAttributes() {return ['disabled']}
    attributeChangedCallback() {
      const disabled=this.hasAttribute('disabled');
      this.#button.disabled=disabled;
      if (disabled) this.#cancel();
    }
    connectedCallback() {
      this.#media.addEventListener('change', this.#system);
      this.#observer.observe(this.#canvas);
      this.#sync();
    }
    disconnectedCallback() {
      this.#media.removeEventListener('change', this.#system);
      this.#observer.disconnect();
      cancelAnimationFrame(this.#raf);
      this.#pointer = null;
      this.#raf = this.#time = this.#releaseAt = 0;
    }
    get checked() { return this.#override ?? !this.#media.matches; }
    set checked(value) {
      this.#override = value == null ? null : Boolean(value);
      this.#sync();
    }
    #sync() {
      this.#button.setAttribute('aria-checked', String(this.checked));
      this.#x = +this.checked;
      this.#v = this.#pressure = this.#pv = 0;
      this.#draw();
    }
    #system = () => {
      const was = this.#button.getAttribute('aria-checked') === 'true';
      this.#cancel();
      this.#sync();
      if (was !== this.checked) this.dispatchEvent(new Event('change', {bubbles:true}));
    };
    #choose(next) {
      const old = this.checked;
      this.#override = next;
      this.#button.setAttribute('aria-checked', String(next));
      if (old !== next) {
        this.#releaseAt = performance.now() + 132;
        this.dispatchEvent(new Event('change', {bubbles:true}));
      }
      this.#schedule();
    }
    #cancel() {
      const p = this.#pointer;
      this.#pointer = null;
      if (p && this.#button.hasPointerCapture(p.id)) this.#button.releasePointerCapture(p.id);
      this.#releaseAt = 0;
      this.#schedule();
    }
    #schedule() {
      if (!this.isConnected) return;
      if (this.#media.matches) {
        cancelAnimationFrame(this.#raf);
        this.#time = this.#raf = 0;
        this.#sync();
        return;
      }
      if (!this.#raf) this.#raf = requestAnimationFrame(this.#step);
    }
    #step = t => {
      this.#raf = 0;
      const to = this.#pointer?.goal ?? +this.checked;
      const press = +(this.#pointer !== null || t < this.#releaseAt);
      let left = Math.min(.05, this.#time ? (t - this.#time)/1000 : .008);
      this.#time = t;
      while (left > 0) {
        const h = Math.min(.004, left);
        const k = this.#pointer?.drag ? 52 : 24;
        this.#v += (k*k*(to-this.#x) - k*1.52*this.#v)*h;
        this.#x += this.#v*h;
        this.#pv += (1080*(press-this.#pressure) - 48*this.#pv)*h;
        this.#pressure += this.#pv*h;
        left -= h;
      }
      const moving = Math.abs(to-this.#x)+Math.abs(this.#v)/20+
        Math.abs(press-this.#pressure)+Math.abs(this.#pv)/30 > .001;
      if (moving || (!this.#pointer && press)) this.#schedule();
      else {
        this.#time = this.#v = this.#pv = 0;
        this.#x = to;
        this.#pressure = press;
      }
      this.#draw();
    };

    // Cache the lens in normalized local coordinates. Each output pixel samples
    // the same capsule distance field as the outer track at a displaced position.
    #initMap(s) {
      this.#scale = s;
      this.#canvas.width = 76*s;
      this.#canvas.height = 48*s;
      const n = 48*s;
      this.#image = this.#ctx.createImageData(n,n);
      this.#maps = [];
      for (let j=0; j<n; j++) for (let i=0; i<n; i++) {
        const x = (i+.5)/s-24, y = (j+.5)/s-24;
        const r = Math.hypot(x,y)/24;
        if (r > 1) continue;
        const bend = .76 + .49*smooth((r-.32)/.54) - .55*smooth((r-.91)/.09);
        const rim = smooth((r-.87)/.13);
        const light = clamp(.48 - (x*.47 + y*.86)/39);
        const shine = rim*(.24 + .7*Math.pow(Math.abs(light*2-1),2))
          + .18*clamp((-y+7)/24) + .40*smooth((r-.76)/.19)*light**3;
        const edge = smooth((1-r)*15*s);
        this.#maps.push([(j*n+i)*4, x*bend/24,y*bend/24,clamp(shine),edge,rim,r]);
      }
    }
    #draw() {
      const s = Math.min(3, Math.max(2, Math.ceil(devicePixelRatio || 1)));
      if (s !== this.#scale) this.#initMap(s);
      const c = this.#ctx, p = clamp(this.#pressure);
      const cx = 25 + this.#x*26;
      const speed = Math.min(1,Math.abs(this.#v)/9);
      const rx = 11 + 6.2*p + 2.8*speed;
      const ry = 11 + 6.2*p - .65*speed;
      const on = smooth(this.#x);
      const red = 128 - 107*on, green = 127 - 106*on, blue = 124 - 103*on;
      c.setTransform(s,0,0,s,0,0);
      c.clearRect(0,0,76,48);
      c.beginPath();
      c.roundRect(11,10,54,28,14);
      c.fillStyle = `rgb(${red} ${green} ${blue})`;
      c.fill();
      c.lineWidth=.7;
      c.strokeStyle='rgba(15,26,38,.14)';
      c.stroke();
      c.save();
      c.beginPath();
      c.ellipse(cx,24,rx,ry,0,0,Math.PI*2);
      c.shadowColor = 'rgba(0,13,35,.30)';
      c.shadowBlur = (3 + 2*p)*s;
      c.shadowOffsetY = (1.3 + p)*s;
      c.fillStyle='white';
      c.fill();
      c.restore();
      const rgba = this.#image.data;
      // Track centers at (25,24) and (51,24). Refraction pulls the far edge
      // inward near the rim, with a bright line along the top of the lens.
      for (const [i,u,v,shine,edge,rim,r] of this.#maps) {
        const dx = Math.max(0, Math.abs(cx + u*rx - 38)-13);
        const dist = Math.sqrt(dx*dx+v*v*ry*ry);
        const ink = clamp(14.55-dist)*(.015 + .86*p)*(1-shine);
        const shade = (1-shine)*(4 + rim*(30+75*p)+p*clamp(dist-14)*clamp(.95-r)*75);
        rgba[i] = 255 - shade - ink*(255-red);
        rgba[i+1] = 255 - shade - ink*(255-green);
        rgba[i+2] = 255 - shade*.82 - ink*(255-blue);
        rgba[i+3] = 255*edge;
      }
      const layer = this._layer ??= document.createElement('canvas');
      if (layer.width !== this.#image.width) layer.width = layer.height = this.#image.width;
      const off = this._off ??= layer.getContext('2d');
      off.putImageData(this.#image,0,0);
      c.imageSmoothingQuality='high';
      c.drawImage(layer,cx-rx,24-ry,rx*2,ry*2);
      c.beginPath();
      c.ellipse(cx,24,rx-.6,ry-.6,0,0,Math.PI*2);
      c.strokeStyle='rgba(255,255,255,.82)';
      c.lineWidth=.75;
      c.stroke();
    }
  }
  customElements.define('motion-switch', MotionSwitch);
})();
