import React, { Suspense, lazy } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  Clock,
  CloudUpload,
  KeyRound,
  Link2,
  Lock,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { useAuth } from '../context/AuthContext';

const VaultHero3D = lazy(() =>
  import('../components/VaultHero3D').then((m) => ({ default: m.VaultHero3D }))
);

const steps = [
  {
    num: '01',
    title: 'Upload Directly to Private S3',
    desc: 'Request a short-lived presigned upload URL and stream encrypted files straight to private AWS S3.',
    icon: CloudUpload,
  },
  {
    num: '02',
    title: 'Configure Access Controls',
    desc: 'Set expiration windows, password protection, and strict download caps backed by hashed tokens.',
    icon: Lock,
  },
  {
    num: '03',
    title: 'Share & Track Downloads',
    desc: 'Send a clean URL to anyone. Every download is verified server-side, logged atomically, and visualized live.',
    icon: BarChart3,
  },
];

const features = [
  {
    title: 'Cryptographic Share Tokens',
    desc: '256-bit random tokens are hashed with SHA-256 before hitting PostgreSQL. Raw tokens are never stored.',
    icon: KeyRound,
  },
  {
    title: 'Precision Link Expiration',
    desc: 'Expire links in 1 hour, 24 hours, 7 days, 30 days, or any custom timestamp — and revoke instantly anytime.',
    icon: Clock,
  },
  {
    title: 'Race-Proof Download Caps',
    desc: 'PostgreSQL row-level locking prevents concurrent download bursts from bypassing your maximum download limit.',
    icon: ShieldCheck,
  },
  {
    title: 'Private S3 Presigned URLs',
    desc: 'Zero public buckets. Zero exposed AWS keys. Recipients only receive short-lived download URLs after verification.',
    icon: Zap,
  },
  {
    title: 'Row Level Security (RLS)',
    desc: 'Strict Supabase RLS policies ensure users can only access their own profiles, files, links, and analytics.',
    icon: Lock,
  },
  {
    title: 'Live Download Analytics',
    desc: 'Track daily download trends, top-performing files, and real-time link activity inside a sleek Recharts dashboard.',
    icon: Link2,
  },
];

export const LandingPage: React.FC = () => {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100 overflow-x-clip">
      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-navy-950/75 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/">
            <Logo />
          </Link>
          <nav className="hidden md:flex items-center gap-7 text-sm text-slate-300">
            <a href="#how-it-works" className="hover:text-white transition-colors">How It Works</a>
            <a href="#features" className="hover:text-white transition-colors">Features</a>
            <a href="#security" className="hover:text-white transition-colors">Security</a>
          </nav>
          <div className="flex items-center gap-3">
            {user ? (
              <Link to="/dashboard" className="btn-primary text-sm py-2 px-4">
                Dashboard <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="text-sm text-slate-300 hover:text-white transition-colors px-2">
                  Sign in
                </Link>
                <Link to="/register" className="btn-primary text-sm py-2 px-4">
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative pt-14 pb-20 sm:pt-20 sm:pb-28 bg-grid-pattern bg-[length:44px_44px]">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-navy-950/40 to-navy-950 pointer-events-none" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-6 items-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-vault-violet/15 border border-vault-violet/35 text-xs font-medium text-violet-200 mb-6">
              <Sparkles className="w-3.5 h-3.5 text-cyan-300" />
              Private AWS S3 • Hashed Share Tokens • Supabase RLS
            </div>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08] text-white">
              Your Files. <br />
              Your Links. <br />
              <span className="gradient-text">Your Control.</span>
            </h1>
            <p className="mt-6 text-base sm:text-lg text-slate-300 max-w-xl leading-relaxed">
              DropVault is a zero-compromise cloud file sharing platform. Upload privately to AWS S3,
              generate cryptographically secure share links with expiration and password gates, and track
              every download in real time.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link to={user ? '/dashboard' : '/register'} className="btn-primary text-sm sm:text-base px-6 py-3">
                Get Started <ArrowRight className="w-4 h-4" />
              </Link>
              <a href="#features" className="btn-secondary text-sm sm:text-base px-6 py-3">
                Explore Features
              </a>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-6 text-xs text-slate-400">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" /> AES-256 encrypted at rest
              </span>
              <span className="flex items-center gap-1.5">
                <Lock className="w-4 h-4 text-cyan-400" /> Bcrypt password gates
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-violet-400" /> Instant link revocation
              </span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.7, delay: 0.1 }}
          >
            <Suspense
              fallback={
                <div className="w-full h-[360px] sm:h-[430px] rounded-3xl glass-card flex items-center justify-center text-slate-500 text-sm">
                  Loading 3D Vault...
                </div>
              }
            >
              <VaultHero3D />
            </Suspense>
          </motion.div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20 border-t border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <p className="text-xs font-mono uppercase tracking-widest text-vault-cyan mb-2">How It Works</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-white">Three steps to complete control</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {steps.map((s, idx) => (
              <motion.div
                key={s.num}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.1 }}
                className="glass-card-hover p-7"
              >
                <div className="flex items-center justify-between mb-5">
                  <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-vault-violet/25 to-vault-cyan/25 border border-white/10 flex items-center justify-center">
                    <s.icon className="w-5 h-5 text-cyan-300" />
                  </div>
                  <span className="font-mono text-sm text-slate-500">{s.num}</span>
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">{s.title}</h3>
                <p className="text-sm text-slate-400 leading-relaxed">{s.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Key Features */}
      <section id="features" className="py-20 border-t border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <p className="text-xs font-mono uppercase tracking-widest text-vault-purple mb-2">Key Features</p>
            <h2 className="text-3xl sm:text-4xl font-bold text-white">Built for teams that care about security</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f, idx) => (
              <motion.div
                key={f.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.06 }}
                className="glass-card-hover p-6"
              >
                <div className="w-10 h-10 rounded-xl bg-vault-violet/20 border border-vault-violet/35 flex items-center justify-center mb-4">
                  <f.icon className="w-5 h-5 text-violet-300" />
                </div>
                <h3 className="text-base font-semibold text-white mb-2">{f.title}</h3>
                <p className="text-sm text-slate-400 leading-relaxed">{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Security & Privacy */}
      <section id="security" className="py-20 border-t border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="glass-card p-8 sm:p-12 border-vault-cyan/20 bg-gradient-to-br from-navy-900/80 via-navy-900/60 to-vault-violet/10">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
              <div>
                <p className="text-xs font-mono uppercase tracking-widest text-vault-cyan mb-2">
                  Security & Privacy
                </p>
                <h2 className="text-3xl font-bold text-white mb-4">Why DropVault?</h2>
                <p className="text-slate-300 text-sm sm:text-base leading-relaxed mb-6">
                  Traditional file-sharing links expose raw object URLs or store plaintext tokens.
                  DropVault separates identity, metadata, and encrypted binary storage with defense-in-depth
                  across every layer.
                </p>
                <ul className="space-y-3 text-sm text-slate-300">
                  {[
                    'Server-side Supabase JWT verification on every private API route',
                    'Strict PostgreSQL Row Level Security isolating every tenant',
                    'No public S3 buckets, no exposed AWS keys, no service-role keys in browser',
                    'Helmet headers, strict CORS allowlists, Zod validation, and rate limiting',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="grid grid-cols-2 gap-4">
                {[
                  { label: 'Share Token Entropy', value: '256-bit' },
                  { label: 'Max File Size', value: '50 MB' },
                  { label: 'Default Quota', value: '1 GB' },
                  { label: 'Presigned URL TTL', value: '120 sec' },
                ].map((stat) => (
                  <div key={stat.label} className="p-5 rounded-2xl bg-navy-950/75 border border-white/[0.08]">
                    <p className="text-2xl sm:text-3xl font-bold gradient-text">{stat.value}</p>
                    <p className="text-xs text-slate-400 mt-1">{stat.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Call to Action */}
      <section className="py-20 text-center">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <h2 className="text-3xl sm:text-4xl font-bold text-white">Take control of every file you share</h2>
          <p className="text-slate-400 mt-4 text-sm sm:text-base">
            Create your DropVault account in seconds and start issuing expiring, password-protected links.
          </p>
          <div className="mt-8 flex justify-center gap-4">
            <Link to={user ? '/dashboard' : '/register'} className="btn-primary px-7 py-3">
              Launch DropVault <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/[0.07] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <Logo size="sm" />
          <p className="text-xs text-slate-500">
            © {new Date().getFullYear()} DropVault. Your Files. Your Links. Your Control.
          </p>
        </div>
      </footer>
    </div>
  );
};
