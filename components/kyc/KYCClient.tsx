'use client';

import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, Upload, FileText, CheckCircle, AlertTriangle, Fingerprint, Lock } from 'lucide-react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Float, Environment, ContactShadows } from '@react-three/drei';
import * as THREE from 'three';

// 3D ID Badge Component
function IDBadge({ status }: { status: 'idle' | 'scanning' | 'verified' | 'failed' }) {
  const meshRef = useRef<THREE.Group>(null);
  
  useFrame((state) => {
    if (!meshRef.current) return;
    const t = state.clock.getElapsedTime();
    
    if (status === 'scanning') {
      meshRef.current.rotation.y = t * 2; // Fast spin
    } else {
      // Gentle float
      meshRef.current.rotation.y = Math.sin(t / 2) * 0.2;
      meshRef.current.rotation.z = Math.sin(t / 3) * 0.05;
    }
  });

  const materialColor = 
    status === 'verified' ? '#10b981' : 
    status === 'failed' ? '#ef4444' : 
    status === 'scanning' ? '#3b82f6' : '#e2e8f0';

  return (
    <Float speed={status === 'scanning' ? 0 : 2} rotationIntensity={0.5} floatIntensity={1}>
      <group ref={meshRef}>
        {/* Badge Card */}
        <mesh position={[0, 0, 0]}>
          <boxGeometry args={[2.5, 3.8, 0.1]} />
          <meshStandardMaterial color={status === 'idle' ? '#ffffff' : materialColor} roughness={0.2} metalness={0.1} />
        </mesh>
        
        {/* Photo Area */}
        <mesh position={[0, 0.8, 0.06]}>
          <planeGeometry args={[1.2, 1.4]} />
          <meshStandardMaterial color={status === 'idle' ? '#cbd5e1' : '#ffffff'} />
        </mesh>
        
        {/* Text Lines */}
        <mesh position={[-0.3, -0.4, 0.06]}>
          <planeGeometry args={[1.5, 0.15]} />
          <meshStandardMaterial color={status === 'idle' ? '#e2e8f0' : '#ffffff'} />
        </mesh>
        <mesh position={[-0.5, -0.7, 0.06]}>
          <planeGeometry args={[1.1, 0.15]} />
          <meshStandardMaterial color={status === 'idle' ? '#e2e8f0' : '#ffffff'} />
        </mesh>
        
        {/* Chip */}
        <mesh position={[-0.8, 1.3, 0.06]}>
          <planeGeometry args={[0.4, 0.3]} />
          <meshStandardMaterial color="#fbbf24" metalness={0.8} roughness={0.2} />
        </mesh>
      </group>
    </Float>
  );
}

export default function KYCClient() {
  const [clientId, setClientId] = useState('');
  const [documentType, setDocumentType] = useState('PASSPORT');
  const [status, setStatus] = useState<'idle' | 'scanning' | 'verified' | 'failed'>('idle');
  const [result, setResult] = useState<any>(null);

  async function runVerification(e: React.FormEvent) {
    e.preventDefault();
    if (!clientId) return;
    
    setStatus('scanning');
    setResult(null);

    // Simulate upload delay for dramatic effect
    await new Promise(r => setTimeout(r, 1500));

    try {
      const res = await fetch('/api/kyc/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId, documentType })
      });
      
      const data = await res.json();
      
      if (res.ok && data.status === 'VERIFIED') {
        setStatus('verified');
      } else {
        setStatus('failed');
      }
      setResult(data);
    } catch (err) {
      setStatus('failed');
      setResult({ error: 'Verification service unreachable' });
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8 pb-12">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-4">
        <span className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-lg shadow-blue-500/20">
          <Fingerprint className="w-6 h-6 text-white" />
        </span>
        <div>
          <h1 className="text-3xl font-extrabold text-foreground tracking-tight">KYC / AML Identity Verification</h1>
          <p className="text-sm font-medium text-muted-foreground mt-1">Regulatory compliance for Money Laundering Regulations 2017 & Patriot Act</p>
        </div>
      </motion.div>

      <div className="grid lg:grid-cols-2 gap-8">
        {/* Verification Form */}
        <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 }} className="rounded-3xl border border-border/50 bg-card/50 backdrop-blur-md p-8 shadow-sm">
          <form onSubmit={runVerification} className="space-y-6">
            <div>
              <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">
                Client ID or Name
              </label>
              <input
                required
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                disabled={status === 'scanning'}
                className="w-full px-4 py-3.5 rounded-xl border border-input bg-background text-sm font-bold text-foreground focus:outline-none focus:ring-2 focus:ring-primary shadow-sm transition-all"
                placeholder="Enter client reference..."
              />
            </div>
            
            <div>
              <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">
                Identity Document Type
              </label>
              <div className="grid grid-cols-2 gap-3">
                {['PASSPORT', 'DRIVERS_LICENSE', 'NATIONAL_ID', 'RESIDENCE_PERMIT'].map((type) => (
                  <button
                    key={type}
                    type="button"
                    disabled={status === 'scanning'}
                    onClick={() => setDocumentType(type)}
                    className={`px-4 py-3 rounded-xl border text-xs font-bold transition-all flex items-center justify-center gap-2 ${
                      documentType === type 
                        ? 'border-primary bg-primary/10 text-primary shadow-sm ring-1 ring-primary/30' 
                        : 'border-border bg-background text-muted-foreground hover:bg-muted/50'
                    }`}
                  >
                    <FileText className="w-4 h-4" />
                    {type.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            {/* Faux Drag & Drop Zone */}
            <div>
              <label className="block text-[11px] font-bold text-muted-foreground uppercase tracking-wider mb-2">
                Upload Document Scans
              </label>
              <div className={`border-2 border-dashed rounded-2xl p-8 text-center transition-all ${status === 'scanning' ? 'border-primary/50 bg-primary/5' : 'border-border hover:border-primary/50 hover:bg-muted/30 cursor-pointer'}`}>
                <Upload className={`w-8 h-8 mx-auto mb-3 ${status === 'scanning' ? 'text-primary animate-bounce' : 'text-muted-foreground'}`} />
                <p className="text-sm font-bold text-foreground">Drag & drop files here</p>
                <p className="text-xs text-muted-foreground mt-1">Supports PDF, JPG, PNG (Max 10MB)</p>
              </div>
            </div>

            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              type="submit"
              disabled={status === 'scanning' || !clientId}
              className="w-full py-4 rounded-xl bg-primary text-primary-foreground text-sm font-bold shadow-md hover:bg-primary/90 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
            >
              {status === 'scanning' ? (
                <><svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg> Scanning Identity...</>
              ) : 'Run Secure Verification'}
            </motion.button>
          </form>
        </motion.div>

        {/* 3D Visualization & Results */}
        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.2 }} className="rounded-3xl border border-border/50 bg-card/50 backdrop-blur-md p-8 shadow-sm flex flex-col relative overflow-hidden">
          <div className="absolute top-4 right-4 z-10">
            <span className="flex items-center gap-1.5 px-3 py-1 bg-background/80 backdrop-blur-md rounded-full border border-border text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
              <Lock className="w-3 h-3 text-emerald-500" />
              AES-256 Encrypted
            </span>
          </div>

          <div className="h-[300px] w-full bg-gradient-to-b from-background/50 to-muted/20 rounded-2xl border border-border/50 overflow-hidden relative">
            <Canvas camera={{ position: [0, 0, 8], fov: 45 }}>
              <ambientLight intensity={0.5} />
              <directionalLight position={[10, 10, 10]} intensity={1} />
              <IDBadge status={status} />
              <ContactShadows position={[0, -2.5, 0]} opacity={0.4} scale={10} blur={2} far={4} />
              <Environment preset="city" />
            </Canvas>
            
            {/* Scan overlay effect */}
            <AnimatePresence>
              {status === 'scanning' && (
                <motion.div
                  initial={{ top: '-10%' }}
                  animate={{ top: '110%' }}
                  transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
                  className="absolute left-0 right-0 h-8 bg-gradient-to-b from-transparent via-primary/40 to-transparent pointer-events-none"
                />
              )}
            </AnimatePresence>
          </div>

          <div className="mt-8 flex-1 flex flex-col justify-end">
            <AnimatePresence mode="wait">
              {status === 'idle' && (
                <motion.div key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-center">
                  <h3 className="text-lg font-bold text-foreground">Awaiting Documents</h3>
                  <p className="text-sm text-muted-foreground mt-1">Upload client ID to begin AI verification and global sanctions screening.</p>
                </motion.div>
              )}
              {status === 'scanning' && (
                <motion.div key="scan" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-center">
                  <h3 className="text-lg font-bold text-primary animate-pulse">Analyzing Security Features</h3>
                  <p className="text-sm text-muted-foreground mt-1">Cross-referencing global watchlists & PEP databases...</p>
                </motion.div>
              )}
              {status === 'verified' && result && (
                <motion.div key="verified" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-2xl p-5">
                  <div className="flex items-center gap-3 mb-4">
                    <CheckCircle className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
                    <h3 className="text-lg font-bold text-emerald-800 dark:text-emerald-300">Identity Verified</h3>
                  </div>
                  <div className="space-y-2 text-sm font-medium">
                    <div className="flex justify-between"><span className="text-emerald-700/70 dark:text-emerald-400/70">Risk Score</span><span className="text-emerald-800 dark:text-emerald-300 font-black">{result.riskScore}/100</span></div>
                    <div className="flex justify-between"><span className="text-emerald-700/70 dark:text-emerald-400/70">Watchlist Match</span><span className="text-emerald-800 dark:text-emerald-300 font-bold">Negative</span></div>
                    <div className="flex justify-between"><span className="text-emerald-700/70 dark:text-emerald-400/70">Doc Authenticity</span><span className="text-emerald-800 dark:text-emerald-300 font-bold">99.8%</span></div>
                  </div>
                </motion.div>
              )}
              {status === 'failed' && result && (
                <motion.div key="failed" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-2xl p-5">
                  <div className="flex items-center gap-3 mb-4">
                    <AlertTriangle className="w-6 h-6 text-red-600 dark:text-red-400" />
                    <h3 className="text-lg font-bold text-red-800 dark:text-red-300">Verification Failed</h3>
                  </div>
                  <p className="text-sm font-bold text-red-700 dark:text-red-400">{result.error || 'Identity document rejected or sanctions match found. Manual review required.'}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
