import React, { useEffect, useRef } from "react";

const Petals = ({ paused = false, burstTrigger = 0 }) => {
  const canvasRef = useRef(null);
  const burstPetalsRef = useRef([]);

  useEffect(() => {
    if (!burstTrigger || paused) return;
    const width = window.innerWidth;
    for (let i = 0; i < 32; i++) {
      burstPetalsRef.current.push({
        x: Math.random() * width,
        y: -15 - Math.random() * 140,
        r: 8 + Math.random() * 9,
        op: 0.75 + Math.random() * 0.25,
        swing: Math.random() * Math.PI * 2,
        swingSpeed: 0.025 + Math.random() * 0.03,
        speedY: 2.4 + Math.random() * 2.4,
        speedX: -1.1 + Math.random() * 2.2,
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: 0.015 + Math.random() * 0.025,
        isHeart: i % 3 === 0,
      });
    }
  }, [burstTrigger, paused]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    if (paused) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      return;
    }

    let animationFrameId;
    let petals = [];
    const maxPetals = 35;

    const resizeCanvas = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    window.addEventListener("resize", resizeCanvas);
    resizeCanvas();

    const createPetal = (initialY = false) => ({
      x: Math.random() * canvas.width,
      y: initialY ? Math.random() * canvas.height : -20,
      r: 6 + Math.random() * 8,
      op: 0.4 + Math.random() * 0.5,
      swing: Math.random() * Math.PI * 2,
      swingSpeed: 0.01 + Math.random() * 0.02,
      speedY: 1.2 + Math.random() * 1.5,
      speedX: -0.3 + Math.random() * 0.6,
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: 0.005 + Math.random() * 0.01,
    });

    for (let i = 0; i < maxPetals; i++) {
      petals.push(createPetal(true));
    }

    const drawPetal = (context, petal) => {
      context.save();
      context.translate(petal.x, petal.y);
      context.rotate(petal.rotation);

      if (petal.isHeart) {
        const s = petal.r * 0.9;
        context.beginPath();
        context.moveTo(0, s * 0.3);
        context.bezierCurveTo(-s, -s * 0.4, -s * 0.5, -s * 1.1, 0, -s * 0.45);
        context.bezierCurveTo(s * 0.5, -s * 1.1, s, -s * 0.4, 0, s * 0.3);
        context.fillStyle = `rgba(255, 77, 136, ${petal.op})`;
        context.fill();
        context.restore();
        return;
      }

      context.beginPath();
      context.moveTo(0, 0);
      context.bezierCurveTo(-petal.r, -petal.r, -petal.r * 1.5, petal.r / 2, 0, petal.r);
      context.bezierCurveTo(petal.r * 1.5, petal.r / 2, petal.r, -petal.r, 0, 0);
      context.fillStyle = `rgba(255, 182, 193, ${petal.op})`;
      context.fill();

      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(0, petal.r * 0.85);
      context.strokeStyle = `rgba(255, 105, 180, ${petal.op * 0.5})`;
      context.lineWidth = 1;
      context.stroke();

      context.restore();
    };

    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      petals.forEach((petal, index) => {
        petal.y += petal.speedY;
        petal.x += petal.speedX + Math.sin(petal.swing) * 0.4;
        petal.rotation += petal.rotationSpeed;
        petal.swing += petal.swingSpeed;

        if (petal.y > canvas.height + 20 || petal.x < -20 || petal.x > canvas.width + 20) {
          petals[index] = createPetal(false);
        }

        drawPetal(ctx, petal);
      });

      if (burstPetalsRef.current.length > 0) {
        burstPetalsRef.current = burstPetalsRef.current.filter((p) => {
          p.y += p.speedY;
          p.x += p.speedX + Math.sin(p.swing) * 0.8;
          p.rotation += p.rotationSpeed;
          p.swing += p.swingSpeed;
          drawPetal(ctx, p);
          return p.y <= canvas.height + 30;
        });
      }

      animationFrameId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.removeEventListener("resize", resizeCanvas);
      cancelAnimationFrame(animationFrameId);
    };
  }, [paused]);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        width: "100%",
        height: "100%",
        pointerEvents: "none",
        zIndex: 0,
      }}
    />
  );
};

export default React.memo(Petals);
