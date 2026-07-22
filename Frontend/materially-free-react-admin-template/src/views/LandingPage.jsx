import { useEffect, useRef } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { CircularProgress, Box } from '@mui/material';
import { useAuth } from 'context/AuthContext';
import { getHomePath } from 'utils/authRoutes';

const CSS = `
.kn * { box-sizing: border-box; margin: 0; padding: 0; }
.kn { font-family: 'Segoe UI',-apple-system,BlinkMacSystemFont,'Helvetica Neue',Arial,sans-serif;
  --g-deep:#0B5E4A; --g-mid:#17A077; --g-mint:#6EDFC0; --amb:#E8962A; --hero:#0B3D30;
  --bg:#F4EFE6; --surf:#FFFFFF; --surf2:#EAE5DC; --tx:#131C18; --txm:#3A5048;
  --txq:#78978A; --bdr:#C6D5CE; --ico:#D2EDE6; --stat:#0B5E4A;
  --shmd:0 4px 18px rgba(11,62,48,.11); --shlg:0 12px 40px rgba(11,62,48,.16);
  background:var(--bg); color:var(--tx); line-height:1.6; min-height:100vh;
  -webkit-font-smoothing:antialiased; }
@media(prefers-color-scheme:dark){.kn{
  --bg:#0C1810; --surf:#152219; --surf2:#1C2E22; --tx:#E2EDE8; --txm:#A4C4B4;
  --txq:#607A6C; --bdr:#283E32; --ico:#1A3828; --stat:#2FCEA0;
  --shmd:0 4px 18px rgba(0,0,0,.3); --shlg:0 12px 40px rgba(0,0,0,.4);}}
.kn a{text-decoration:none;color:inherit;}
.kn .wrap{max-width:1140px;margin:0 auto;padding:0 28px;}

/* ── BUTTONS ── */
.kn .btn{display:inline-flex;align-items:center;justify-content:center;
  padding:11px 24px;border-radius:9px;font-weight:700;font-size:14px;
  letter-spacing:.01em;border:none;cursor:pointer;white-space:nowrap;
  transition:transform .17s,box-shadow .17s,background .17s,border-color .17s;}
.kn .btn:focus-visible{outline:2px solid var(--g-mint);outline-offset:3px;}
.kn .btn-lg{padding:14px 34px;font-size:15px;border-radius:10px;}
.kn .btn-ghost{background:transparent;border:1.5px solid rgba(255,255,255,.42);color:#fff;}
.kn .btn-ghost:hover{background:rgba(255,255,255,.09);border-color:rgba(255,255,255,.7);}
.kn .btn-teal{background:var(--g-mid);color:#fff;border:1.5px solid transparent;}
.kn .btn-teal:hover{background:#13C087;transform:translateY(-1px);box-shadow:0 5px 18px rgba(23,160,119,.38);}
.kn .btn-amb{background:var(--amb);color:#fff;border:1.5px solid transparent;}
.kn .btn-amb:hover{background:#F0A830;transform:translateY(-1px);box-shadow:0 5px 18px rgba(232,150,42,.38);}

/* ── NAV ── */
.kn .nav{position:fixed;top:0;left:0;right:0;z-index:200;padding:18px 0;
  transition:background .28s,backdrop-filter .28s,box-shadow .28s;}
.kn .nav.pinned{background:rgba(11,61,48,.95);backdrop-filter:blur(14px);
  -webkit-backdrop-filter:blur(14px);box-shadow:0 2px 24px rgba(0,0,0,.28);}
.kn .nav-inner{display:flex;align-items:center;justify-content:space-between;}
.kn .logo{display:flex;align-items:center;gap:10px;}
.kn .logo-mark{width:36px;height:36px;background:var(--g-mint);border-radius:9px;
  display:flex;align-items:center;justify-content:center;flex-shrink:0;}
.kn .logo-name{font-size:18px;font-weight:900;letter-spacing:-.01em;color:#fff;}
.kn .logo-name b{color:var(--g-mint);}
.kn .nav-ctas{display:flex;gap:10px;align-items:center;}

/* ── HERO ── */
.kn .hero{background:var(--hero);min-height:100svh;position:relative;overflow:hidden;
  display:flex;flex-direction:column;}
.kn #kn-canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:.5;}
.kn .hero-body{flex:1;display:flex;align-items:center;position:relative;z-index:1;padding:130px 0 80px;}
.kn .hero-tag{display:inline-flex;align-items:center;gap:8px;
  background:rgba(110,223,192,.13);border:1px solid rgba(110,223,192,.32);color:var(--g-mint);
  padding:5px 14px;border-radius:100px;font-size:11px;font-weight:800;
  letter-spacing:.1em;text-transform:uppercase;margin-bottom:26px;}
.kn .hero-tag::before{content:'';width:6px;height:6px;border-radius:50%;
  background:var(--g-mint);animation:kn-blink 2s ease-in-out infinite;flex-shrink:0;}
@keyframes kn-blink{0%,100%{opacity:1;}50%{opacity:.3;}}
.kn .hero-h1{font-size:clamp(42px,6.5vw,74px);font-weight:900;line-height:1.03;
  letter-spacing:-.035em;color:#fff;text-wrap:balance;max-width:660px;}
.kn .hero-h1 em{font-style:normal;color:var(--g-mint);}
.kn .hero-city{font-size:clamp(22px,3.2vw,36px);font-weight:300;color:rgba(255,255,255,.42);
  letter-spacing:-.01em;margin-top:10px;margin-bottom:26px;}
.kn .hero-sub{font-size:16px;line-height:1.7;color:rgba(255,255,255,.58);max-width:460px;margin-bottom:40px;}
.kn .hero-ctas{display:flex;flex-wrap:wrap;gap:12px;}
.kn .hero-scroll{position:absolute;bottom:30px;left:50%;transform:translateX(-50%);z-index:1;
  display:flex;flex-direction:column;align-items:center;gap:8px;
  color:rgba(255,255,255,.28);font-size:10px;letter-spacing:.12em;text-transform:uppercase;}
.kn .scroll-bar{width:1px;height:44px;background:linear-gradient(to bottom,rgba(110,223,192,.55),transparent);
  animation:kn-scroll 1.9s ease-in-out infinite;}
@keyframes kn-scroll{0%,100%{opacity:1;transform:scaleY(1);}50%{opacity:.35;transform:scaleY(.55);}}

/* ── STATS ── */
.kn .stats{background:var(--surf);}
.kn .stats-grid{display:grid;grid-template-columns:repeat(4,1fr);border-left:1px solid var(--bdr);}
.kn .stat{padding:52px 28px;border-right:1px solid var(--bdr);border-bottom:1px solid var(--bdr);text-align:center;}
.kn .stat-n{font-size:clamp(38px,4.5vw,58px);font-weight:900;letter-spacing:-.04em;
  line-height:1;color:var(--stat);font-variant-numeric:tabular-nums;margin-bottom:10px;}
.kn .stat-plus{color:var(--amb);}
.kn .stat-lbl{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;
  color:var(--txq);line-height:1.4;}

/* ── SECTION HEADER ── */
.kn .s-eye{font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.14em;
  color:var(--g-mid);margin-bottom:10px;}
.kn .s-ttl{font-size:clamp(28px,4vw,44px);font-weight:900;letter-spacing:-.03em;line-height:1.08;
  text-wrap:balance;color:var(--tx);margin-bottom:14px;}
.kn .s-sub{font-size:15px;color:var(--txq);line-height:1.7;max-width:520px;margin-bottom:52px;}

/* ── SERVICES ── */
.kn .services{padding:96px 0;background:var(--bg);}
.kn .srv-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:20px;}
.kn .srv-card{background:var(--surf);border:1px solid var(--bdr);border-radius:18px;
  padding:36px 36px 40px;position:relative;overflow:hidden;
  transition:transform .2s,box-shadow .2s;}
.kn .srv-card::after{content:'';position:absolute;inset:0 0 auto 0;height:3px;
  background:linear-gradient(90deg,var(--g-mid),var(--g-mint));
  transform:scaleX(0);transform-origin:left;transition:transform .25s;}
.kn .srv-card:hover{transform:translateY(-3px);box-shadow:var(--shlg);}
.kn .srv-card:hover::after{transform:scaleX(1);}
.kn .srv-ico{width:50px;height:50px;border-radius:13px;background:var(--ico);
  display:flex;align-items:center;justify-content:center;margin-bottom:20px;}
.kn .srv-h{font-size:18px;font-weight:800;letter-spacing:-.02em;color:var(--tx);margin-bottom:9px;}
.kn .srv-p{font-size:13.5px;color:var(--txq);line-height:1.65;}

/* ── HOW ── */
.kn .how{padding:96px 0;background:var(--hero);position:relative;overflow:hidden;}
.kn .how-wm{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);
  font-size:clamp(100px,18vw,220px);font-weight:900;color:rgba(255,255,255,.025);
  white-space:nowrap;pointer-events:none;letter-spacing:-.06em;user-select:none;}
.kn .how .s-eye{color:var(--g-mint);}
.kn .how .s-ttl{color:#fff;}
.kn .how .s-sub{color:rgba(255,255,255,.45);}
.kn .steps{display:grid;grid-template-columns:repeat(4,1fr);position:relative;}
.kn .steps::before{content:'';position:absolute;top:27px;
  left:calc(12.5% + 22px);right:calc(12.5% + 22px);
  height:1px;background:rgba(110,223,192,.2);}
.kn .step{padding:0 20px;position:relative;z-index:1;}
.kn .step-num{width:54px;height:54px;border-radius:50%;border:1.5px solid rgba(110,223,192,.35);
  background:rgba(110,223,192,.07);color:var(--g-mint);font-size:18px;font-weight:900;
  letter-spacing:-.02em;display:flex;align-items:center;justify-content:center;margin-bottom:22px;}
.kn .step:first-child .step-num{background:var(--g-mid);border-color:var(--g-mid);color:#fff;}
.kn .step-h{font-size:15px;font-weight:800;color:#fff;margin-bottom:8px;letter-spacing:-.01em;}
.kn .step-p{font-size:13px;color:rgba(255,255,255,.46);line-height:1.62;}

/* ── CENTRES ── */
.kn .centres{padding:96px 0;background:var(--surf2);}
.kn .ctrs-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;}
.kn .ctr{background:var(--surf);border:1px solid var(--bdr);border-radius:12px;padding:20px 22px;
  display:flex;align-items:flex-start;gap:14px;transition:box-shadow .18s;}
.kn .ctr:hover{box-shadow:var(--shmd);}
.kn .c-dot{width:9px;height:9px;border-radius:50%;background:var(--g-mid);flex-shrink:0;margin-top:5px;}
.kn .c-name{font-size:14px;font-weight:700;color:var(--tx);margin-bottom:2px;}
.kn .c-type{font-size:12px;color:var(--txq);}

/* ── FOOTER ── */
.kn footer{background:#080F0C;padding:64px 0 32px;color:rgba(255,255,255,.44);}
.kn .ft-grid{display:grid;grid-template-columns:2.2fr 1fr 1fr;gap:52px;margin-bottom:52px;}
.kn .ft-brand .logo-name{display:block;font-size:20px;margin-bottom:14px;}
.kn .ft-brand p{font-size:13px;line-height:1.75;max-width:270px;}
.kn .ft-h{font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;
  color:rgba(255,255,255,.75);margin-bottom:16px;}
.kn .ft-ul{list-style:none;display:flex;flex-direction:column;gap:11px;}
.kn .ft-ul li a{font-size:13.5px;color:rgba(255,255,255,.4);transition:color .15s;}
.kn .ft-ul li a:hover{color:var(--g-mint);}
.kn .ft-bot{border-top:1px solid rgba(255,255,255,.07);padding-top:28px;
  display:flex;justify-content:space-between;align-items:center;
  font-size:12px;flex-wrap:wrap;gap:8px;}

/* ── RESPONSIVE ── */
@media(max-width:860px){
  .kn .stats-grid{grid-template-columns:repeat(2,1fr);}
  .kn .srv-grid{grid-template-columns:1fr;}
  .kn .steps{grid-template-columns:1fr 1fr;gap:40px 20px;}
  .kn .steps::before{display:none;}
  .kn .ctrs-grid{grid-template-columns:1fr 1fr;}
  .kn .ft-grid{grid-template-columns:1fr 1fr;}
  .kn .ft-brand{grid-column:1/-1;}
}
@media(max-width:560px){
  .kn .stat{padding:36px 16px;}
  .kn .steps{grid-template-columns:1fr;}
  .kn .ctrs-grid{grid-template-columns:1fr;}
  .kn .ft-grid{grid-template-columns:1fr;}
  .kn .nav-ctas .btn-ghost{display:none;}
  .kn .hero-ctas{flex-direction:column;}
  .kn .btn-lg{width:100%;text-align:center;}
}
@media(prefers-reduced-motion:reduce){
  .kn *,.kn *::before,.kn *::after{animation:none!important;transition-duration:.001ms!important;}
}
`;

export default function LandingPage() {
  const { user, loading } = useAuth();
  const canvasRef = useRef(null);
  const navRef    = useRef(null);

  // Canvas network animation
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let W, H, nodes, animId;
    const N = 34, MAX_D = 155;

    const resize = () => {
      W = canvas.width  = canvas.offsetWidth;
      H = canvas.height = canvas.offsetHeight;
    };
    const mkNode = () => ({
      x:  Math.random() * W,  y:  Math.random() * H,
      vx: (Math.random() - 0.5) * 0.3, vy: (Math.random() - 0.5) * 0.3,
      r:  2.2 + Math.random() * 3.2,   ph: Math.random() * Math.PI * 2,
    });

    resize();
    nodes = Array.from({ length: N }, mkNode);

    const onResize = () => {
      resize();
      nodes.forEach(n => {
        if (n.x > W) n.x = Math.random() * W;
        if (n.y > H) n.y = Math.random() * H;
      });
    };
    window.addEventListener('resize', onResize, { passive: true });

    const frame = () => {
      ctx.clearRect(0, 0, W, H);
      nodes.forEach(n => {
        n.x += n.vx; n.y += n.vy; n.ph += 0.018;
        if (n.x < -24) n.x = W + 24; else if (n.x > W + 24) n.x = -24;
        if (n.y < -24) n.y = H + 24; else if (n.y > H + 24) n.y = -24;
      });
      for (let i = 0; i < N; i++) {
        for (let j = i + 1; j < N; j++) {
          const dx = nodes[i].x - nodes[j].x, dy = nodes[i].y - nodes[j].y;
          const d = Math.sqrt(dx*dx + dy*dy);
          if (d < MAX_D) {
            const a = (1 - d / MAX_D) * 0.38;
            ctx.beginPath();
            ctx.moveTo(nodes[i].x, nodes[i].y);
            ctx.lineTo(nodes[j].x, nodes[j].y);
            ctx.strokeStyle = `rgba(110,223,192,${a})`;
            ctx.lineWidth = 0.7;
            ctx.stroke();
          }
        }
      }
      nodes.forEach(n => {
        const s = 1 + 0.28 * Math.sin(n.ph);
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r * s, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(110,223,192,0.72)';
        ctx.fill();
      });
      animId = requestAnimationFrame(frame);
    };
    frame();

    return () => {
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(animId);
    };
  }, []);

  // Nav pin on scroll
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const h = () => nav.classList.toggle('pinned', window.scrollY > 55);
    window.addEventListener('scroll', h, { passive: true });
    return () => window.removeEventListener('scroll', h);
  }, []);

  // Counter animation
  useEffect(() => {
    const ease = t => t < 0.5 ? 2*t*t : -1 + (4 - 2*t)*t;
    const animate = el => {
      const target = parseInt(el.dataset.target, 10);
      const dur = 1600 + Math.random() * 300;
      const t0 = performance.now();
      const step = now => {
        const p = Math.min((now - t0) / dur, 1);
        el.textContent = Math.round(ease(p) * target).toLocaleString('fr-FR');
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    const seen = new WeakSet();
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting && !seen.has(e.target)) { seen.add(e.target); animate(e.target); }
      });
    }, { threshold: 0.25 });
    document.querySelectorAll('.kn-count').forEach(el => io.observe(el));
    return () => io.disconnect();
  }, []);

  if (loading) return (
    <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh">
      <CircularProgress />
    </Box>
  );

  if (user) return <Navigate to={getHomePath(user.role)} replace />;

  return (
    <div className="kn">
      <style>{CSS}</style>

      {/* ── NAV ── */}
      <nav className="nav" ref={navRef}>
        <div className="wrap">
          <div className="nav-inner">
            <Link to="/" className="logo">
              <div className="logo-mark">
                <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                  <rect x="6.5" y="1" width="5" height="16" rx="2.5" fill="#0B3D30"/>
                  <rect x="1" y="6.5" width="16" height="5" rx="2.5" fill="#0B3D30"/>
                </svg>
              </div>
              <span className="logo-name">KENE<b>YA</b></span>
            </Link>
            <div className="nav-ctas">
              <Link to="/login"    className="btn btn-ghost">Se connecter</Link>
              <Link to="/register" className="btn btn-amb">S&apos;inscrire</Link>
            </div>
          </div>
        </div>
      </nav>

      {/* ── HERO ── */}
      <section className="hero">
        <canvas id="kn-canvas" ref={canvasRef} />
        <div className="wrap">
          <div className="hero-body">
            <div>
              <div className="hero-tag">Plateforme médicale numérique</div>
              <h1 className="hero-h1">La santé <em>numérique</em><br/>au service de</h1>
              <p className="hero-city">Bobo-Dioulasso</p>
              <p className="hero-sub">
                Consultez un médecin qualifié où que vous soyez — en cabinet ou par vidéo.
                Votre santé mérite le meilleur accompagnement.
              </p>
              <div className="hero-ctas">
                <Link to="/login"    className="btn btn-teal btn-lg">Se connecter</Link>
                <Link to="/register" className="btn btn-amb btn-lg">S&apos;inscrire gratuitement</Link>
              </div>
            </div>
          </div>
        </div>
        <div className="hero-scroll">
          <div className="scroll-bar" />
          <span>Découvrir</span>
        </div>
      </section>

      {/* ── STATS ── */}
      <section className="stats">
        <div className="wrap">
          <div className="stats-grid">
            {[
              { target: 1240, plus: true,  label: 'Patients inscrits' },
              { target: 45,   plus: true,  label: 'Médecins disponibles' },
              { target: 8,    plus: false, label: 'Centres de santé' },
              { target: 3600, plus: true,  label: 'Consultations effectuées' },
            ].map(s => (
              <div className="stat" key={s.label}>
                <div className="stat-n">
                  <span className="kn-count" data-target={s.target}>0</span>
                  {s.plus && <span className="stat-plus">+</span>}
                </div>
                <div className="stat-lbl">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── SERVICES ── */}
      <section className="services">
        <div className="wrap">
          <div className="s-eye">Nos services</div>
          <h2 className="s-ttl">Tout ce dont vous avez<br/>besoin, en un endroit</h2>
          <p className="s-sub">
            De la prise de rendez-vous à la consultation en ligne, Keneya accompagne
            chaque étape de votre parcours de soin.
          </p>
          <div className="srv-grid">
            {[
              {
                icon: <svg width="26" height="26" viewBox="0 0 26 26" fill="none"><path d="M3 23h20M5 23V11l8-7 8 7v12M10 23v-6h6v6" stroke="#0B5E4A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>,
                h: 'Consultation présentielle',
                p: "Prenez rendez-vous dans l'un de nos centres de santé partenaires à Bobo-Dioulasso et rencontrez votre médecin en personne.",
              },
              {
                icon: <svg width="26" height="26" viewBox="0 0 26 26" fill="none"><rect x="2" y="6" width="16" height="12" rx="2" stroke="#0B5E4A" strokeWidth="1.8"/><path d="M18 10.5l6-3.5v12l-6-3.5" stroke="#0B5E4A" strokeWidth="1.8" strokeLinejoin="round"/></svg>,
                h: 'Téléconsultation',
                p: 'Consultez votre médecin en vidéo depuis chez vous — sans déplacement, sans attente, disponible 7j/7 pour votre confort.',
              },
              {
                icon: <svg width="26" height="26" viewBox="0 0 26 26" fill="none"><rect x="5" y="2" width="16" height="22" rx="2.5" stroke="#0B5E4A" strokeWidth="1.8"/><path d="M9 9h8M9 13h8M9 17h5" stroke="#0B5E4A" strokeWidth="1.8" strokeLinecap="round"/></svg>,
                h: 'Dossier médical numérique',
                p: 'Votre historique médical complet, centralisé et sécurisé — accessible à tout moment par vous et vos professionnels de santé.',
              },
              {
                icon: <svg width="26" height="26" viewBox="0 0 26 26" fill="none"><ellipse cx="13" cy="13" rx="4.5" ry="9" transform="rotate(40 13 13)" stroke="#0B5E4A" strokeWidth="1.8"/><line x1="7.5" y1="7.5" x2="18.5" y2="18.5" stroke="#0B5E4A" strokeWidth="1.8" strokeLinecap="round"/></svg>,
                h: 'Suivi de traitement',
                p: 'Recevez vos ordonnances numériques, suivez vos traitements et obtenez des rappels pour vos médicaments.',
              },
            ].map(s => (
              <div className="srv-card" key={s.h}>
                <div className="srv-ico">{s.icon}</div>
                <div className="srv-h">{s.h}</div>
                <p className="srv-p">{s.p}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ── */}
      <section className="how">
        <div className="how-wm">KENEYA</div>
        <div className="wrap">
          <div className="s-eye">Comment ça marche</div>
          <h2 className="s-ttl">Quatre étapes simples</h2>
          <p className="s-sub">Prendre soin de votre santé n&apos;a jamais été aussi accessible.</p>
          <div className="steps">
            {[
              { n:1, h:'Créez votre compte',       p:"Inscription gratuite en 2 minutes avec votre téléphone ou adresse e-mail. Aucun document requis." },
              { n:2, h:'Choisissez votre médecin', p:"Parcourez notre annuaire de professionnels et filtrez par spécialité, centre ou disponibilité." },
              { n:3, h:'Prenez rendez-vous',        p:"Sélectionnez un créneau libre et réglez par mobile money, carte ou en espèces." },
              { n:4, h:'Consultez',                 p:"Rejoignez votre séance en vidéo depuis n'importe où ou en personne dans votre centre partenaire." },
            ].map(s => (
              <div className="step" key={s.n}>
                <div className="step-num">{s.n}</div>
                <div className="step-h">{s.h}</div>
                <p className="step-p">{s.p}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CENTRES ── */}
      <section className="centres">
        <div className="wrap">
          <div className="s-eye">Réseau de soins</div>
          <h2 className="s-ttl">Nos centres partenaires</h2>
          <p className="s-sub">
            Un réseau de centres de santé agréés à Bobo-Dioulasso, disponibles en présentiel
            et connectés à la plateforme.
          </p>
          <div className="ctrs-grid">
            {[
              { name:'CHU Sourô Sanou',          type:'Centre Hospitalier Universitaire' },
              { name:'Clinique Santé Plus',       type:'Clinique privée polyvalente' },
              { name:'Centre Médical Secteur 22', type:'Centre de santé de district' },
              { name:'CSPS Koko',                 type:'Centre de santé communautaire' },
              { name:'Centre Saint-Camille',      type:'Établissement confessionnel' },
              { name:'Dispensaire Secteur 8',     type:'Dispensaire municipal' },
            ].map(c => (
              <div className="ctr" key={c.name}>
                <div className="c-dot" />
                <div>
                  <div className="c-name">{c.name}</div>
                  <div className="c-type">{c.type}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer>
        <div className="wrap">
          <div className="ft-grid">
            <div className="ft-brand">
              <span className="logo-name">KENE<b>YA</b></span>
              <p>La plateforme de santé numérique de Bobo-Dioulasso. Rapprocher patients et professionnels de santé pour un accès aux soins plus simple, partout au Burkina Faso.</p>
            </div>
            <div>
              <div className="ft-h">Plateforme</div>
              <ul className="ft-ul">
                <li><Link to="/register">Créer un compte</Link></li>
                <li><Link to="/login">Se connecter</Link></li>
                <li><a href="#services">Nos services</a></li>
                <li><a href="#centres">Centres partenaires</a></li>
              </ul>
            </div>
            <div>
              <div className="ft-h">Contact</div>
              <ul className="ft-ul">
                <li><a href="#">À propos de Keneya</a></li>
                <li><a href="#">Support</a></li>
                <li><a href="#">Confidentialité</a></li>
                <li><a href="mailto:contact@keneya.bf">contact@keneya.bf</a></li>
              </ul>
            </div>
          </div>
          <div className="ft-bot">
            <span>© 2026 Keneya. Tous droits réservés.</span>
            <span>Bobo-Dioulasso, Burkina Faso 🇧🇫</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
