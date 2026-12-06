/**
 * Clockwork Astronomer player controller.
 * Handles 2D platforming, buoy riding, tidal submersion, and staff VFX.
 */
export class Player {
  constructor() {
    this.w = 28;
    this.h = 44;
    this.arenaMinX = 26;
    this.arenaMaxX = 838;
    this.groundY = 678;
    this.reset(120, 620);
  }

  reset(x = 120, y = 620) {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.onGround = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.dropThroughTimer = 0;
    this.submerged = false;
    this.wasSubmerged = false;
    this.integrity = 100;
    this.maxIntegrity = 100;
    this.invulnTimer = 0;
    this.walkCycle = 0;
    this.staffBeamTimer = 0;
    this.staffTarget = null;
    this.ridingBuoy = null;
  }

  triggerStaffBeam(targetX = 960, targetY = 300) {
    this.staffBeamTimer = 0.22;
    this.staffTarget = { x: targetX, y: targetY };
  }

  damage(amount) {
    if (this.invulnTimer > 0) return false;
    this.integrity = Math.max(0, this.integrity - amount);
    this.invulnTimer = 0.9;
    return true;
  }

  heal(amount) {
    this.integrity = Math.min(this.maxIntegrity, this.integrity + amount);
  }

  queueJump() {
    this.jumpBufferTimer = 0.13;
  }

  requestDropThrough() {
    if (this.onGround) {
      this.dropThroughTimer = 0.18;
    }
  }

  update(dt, input, platforms, tide, audio) {
    const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (moveDir !== 0) {
      this.facing = moveDir;
    }

    // Check water submersion at player center
    const centerX = this.x + this.w * 0.5;
    const tideY = tide.getSurfaceYAt(centerX);
    this.wasSubmerged = this.submerged;
    this.submerged = this.y + this.h > tideY + 12;

    if (this.submerged && !this.wasSubmerged) {
      audio?.playSplash();
    }

    // Horizontal acceleration with water drag when submerged
    const maxSpeed = this.submerged ? 195 : 295;
    const accel = this.submerged ? 1100 : 1900;
    const friction = this.submerged ? 900 : 1650;

    if (moveDir !== 0) {
      this.vx += moveDir * accel * dt;
      if (Math.abs(this.vx) > maxSpeed) {
        this.vx = Math.sign(this.vx) * maxSpeed;
      }
      this.walkCycle += dt * (this.onGround ? 11 : 4);
    } else {
      const decel = friction * dt;
      if (Math.abs(this.vx) <= decel) this.vx = 0;
      else this.vx -= Math.sign(this.vx) * decel;
    }

    // Timers
    if (this.onGround) this.coyoteTimer = 0.11;
    else this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);

    if (this.jumpBufferTimer > 0) this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    if (this.dropThroughTimer > 0) this.dropThroughTimer = Math.max(0, this.dropThroughTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.staffBeamTimer > 0) this.staffBeamTimer = Math.max(0, this.staffBeamTimer - dt);

    // Execute jump from ground/coyote or upward swim impulse in tide
    if (this.jumpBufferTimer > 0) {
      if (this.coyoteTimer > 0) {
        this.vy = -575;
        this.onGround = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        audio?.playJump();
      } else if (this.submerged) {
        this.vy = -440;
        this.jumpBufferTimer = 0;
        audio?.playJump();
      }
    }

    // Gravity (gentler with buoyancy when submerged)
    const gravity = this.submerged ? 620 : 1220;
    this.vy = Math.min(this.submerged ? 260 : 720, this.vy + gravity * dt);

    // Carry player vertically if riding a floating buoy
    if (this.ridingBuoy) {
      const dy = this.ridingBuoy.y - this.ridingBuoy.prevY;
      this.y += dy;
    }

    // Integrate X
    this.x += this.vx * dt;
    if (this.x < this.arenaMinX) {
      this.x = this.arenaMinX;
      this.vx = 0;
    } else if (this.x + this.w > this.arenaMaxX) {
      this.x = this.arenaMaxX - this.w;
      this.vx = 0;
    }

    // Integrate Y & resolve one-way / ground collisions
    const prevBottom = this.y + this.h;
    this.y += this.vy * dt;
    const newBottom = this.y + this.h;

    this.onGround = false;
    this.ridingBuoy = null;

    if (this.vy >= 0) {
      for (const plat of platforms) {
        if (plat.passThrough && this.dropThroughTimer > 0) continue;
        const withinX = this.x + this.w - 4 > plat.x && this.x + 4 < plat.x + plat.w;
        if (withinX && prevBottom <= plat.y + 10 && newBottom >= plat.y) {
          this.y = plat.y - this.h;
          this.vy = 0;
          this.onGround = true;
          if (plat.isBuoy) {
            this.ridingBuoy = plat;
          }
          break;
        }
      }
    }

    // Observatory floor boundary
    if (this.y + this.h >= this.groundY) {
      this.y = this.groundY - this.h;
      this.vy = 0;
      this.onGround = true;
    }

    // Integrity drain when submerged vs slow dry recovery
    if (this.submerged) {
      this.integrity = Math.max(0, this.integrity - 13.5 * dt);
    } else if (this.onGround) {
      this.integrity = Math.min(this.maxIntegrity, this.integrity + 3.5 * dt);
    }
  }

  getRect() {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }

  draw(ctx) {
    ctx.save();

    // Blink during invulnerability frames
    if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 16) % 2 === 0) {
      ctx.globalAlpha = 0.45;
    }

    const cx = this.x + this.w / 2;
    const top = this.y;
    const bob = this.onGround && Math.abs(this.vx) > 20 ? Math.sin(this.walkCycle) * 2 : 0;

    // Astrolabe staff beam toward Abacus
    if (this.staffBeamTimer > 0 && this.staffTarget) {
      const alpha = this.staffBeamTimer / 0.22;
      ctx.beginPath();
      ctx.moveTo(cx + this.facing * 14, top + 12);
      ctx.quadraticCurveTo(
        (cx + this.staffTarget.x) * 0.5,
        Math.min(top, this.staffTarget.y) - 45,
        this.staffTarget.x,
        this.staffTarget.y
      );
      ctx.strokeStyle = `rgba(255, 226, 130, ${alpha * 0.78})`;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Trailing lapis astronomer cloak
    const cloakSway = -this.facing * (4 + Math.min(10, Math.abs(this.vx) * 0.035));
    ctx.fillStyle = "#1b3a6b";
    ctx.strokeStyle = "#d4af6a";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(cx - this.facing * 4, top + 16 + bob);
    ctx.lineTo(cx + cloakSway - this.facing * 12, top + 38);
    ctx.lineTo(cx + this.facing * 6, top + 36 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Brass boots
    const stride = this.onGround ? Math.sin(this.walkCycle) * 4 : 3;
    ctx.fillStyle = "#b58435";
    ctx.fillRect(cx - 8 + stride * 0.4, top + 35, 6, 9);
    ctx.fillRect(cx + 2 - stride * 0.4, top + 35, 6, 9);

    // Clockwork torso
    const bodyGrad = ctx.createLinearGradient(this.x, top + 14, this.x + this.w, top + 36);
    bodyGrad.addColorStop(0, "#f0d394");
    bodyGrad.addColorStop(0.6, "#b98939");
    bodyGrad.addColorStop(1, "#6c4b1c");
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.roundRect(cx - 10, top + 14 + bob, 20, 22, 5);
    ctx.fill();
    ctx.strokeStyle = "#fff1c7";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Chest core dial
    ctx.beginPath();
    ctx.arc(cx, top + 24 + bob, 4, 0, Math.PI * 2);
    ctx.fillStyle = this.submerged ? "#ff6b7d" : "#3de0d0";
    ctx.fill();

    // Brass hood / helm
    ctx.beginPath();
    ctx.arc(cx, top + 9 + bob, 9, 0, Math.PI * 2);
    ctx.fillStyle = "#d4af6a";
    ctx.fill();
    ctx.strokeStyle = "#fff1c7";
    ctx.stroke();

    // Glowing eye visor
    ctx.fillStyle = "#081226";
    ctx.beginPath();
    ctx.roundRect(cx + (this.facing > 0 ? -1 : -8), top + 5 + bob, 9, 6, 3);
    ctx.fill();

    ctx.fillStyle = this.submerged ? "#ff7a88" : "#7bf5eb";
    ctx.beginPath();
    ctx.arc(cx + this.facing * 4, top + 8 + bob, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Astrolabe staff
    const staffX = cx + this.facing * 13;
    ctx.strokeStyle = "#e6be6c";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(staffX, top + 40);
    ctx.lineTo(staffX, top + 5 + bob);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(staffX, top + 3 + bob, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = "#3de0d0";
    ctx.fill();
    ctx.strokeStyle = "#fff3cf";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.restore();
  }
}
