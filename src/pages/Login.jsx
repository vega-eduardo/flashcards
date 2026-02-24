import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { motion } from 'framer-motion';
import { Brain, Loader2 } from 'lucide-react';

export default function Login() {
  const navigate = useNavigate();
  const [mode, setMode]         = useState('login');
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoading(true);

    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        // If session is immediately available, email confirmation is disabled
        if (data.session) {
          navigate('/');
        } else {
          setSuccessMsg('Conta criada! Verifique seu e-mail e clique no link de confirmação antes de fazer login.');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        navigate('/');
      }
    } catch (err) {
      const msg =
        err.message.includes('Invalid login credentials')
          ? 'E-mail ou senha incorretos.'
          : err.message.includes('Email not confirmed')
          ? 'E-mail ainda não confirmado. Verifique sua caixa de entrada.'
          : err.message.includes('User already registered')
          ? 'Este e-mail já está cadastrado.'
          : err.message.includes('Password should be at least')
          ? 'A senha deve ter pelo menos 6 caracteres.'
          : err.message.includes('Unable to validate email address')
          ? 'E-mail inválido.'
          : 'Erro ao autenticar. Tente novamente.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (m) => {
    setMode(m);
    setError('');
    setSuccessMsg('');
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '1rem',
      background: 'var(--color-bg)',
    }}>
      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>

      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.2 }}
        style={{ width: '100%', maxWidth: '380px' }}
      >
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{
            display: 'inline-flex',
            padding: '0.875rem',
            background: 'var(--color-surface)',
            borderRadius: '1rem',
            border: '1px solid var(--color-border)',
            marginBottom: '1rem',
          }}>
            <Brain size={32} color="var(--color-text)" />
          </div>
          <h1 style={{ fontSize: '1.5rem', margin: 0, fontWeight: 700 }}>FlashContext</h1>
          <p style={{ color: 'var(--color-text-dim)', fontSize: '0.875rem', margin: '0.25rem 0 0' }}>
            Aprenda inglês com contexto gerado por IA.
          </p>
        </div>

        <div style={{
          background: 'var(--color-surface)',
          border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-lg)',
          padding: '1.5rem',
        }}>
          {/* Tab Toggle */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            background: 'var(--color-bg)',
            borderRadius: 'var(--radius-md)',
            padding: '3px',
            marginBottom: '1.5rem',
            border: '1px solid var(--color-border)',
          }}>
            {[['login', 'Entrar'], ['signup', 'Criar Conta']].map(([m, label]) => (
              <button
                key={m}
                onClick={() => switchMode(m)}
                style={{
                  padding: '0.5rem',
                  border: 'none',
                  borderRadius: 'calc(var(--radius-md) - 2px)',
                  fontSize: '0.875rem',
                  fontWeight: 500,
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                  background: mode === m ? 'var(--color-surface)' : 'transparent',
                  color: mode === m ? 'var(--color-text)' : 'var(--color-text-dim)',
                }}
              >
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <input
              className="input"
              type="email"
              placeholder="seu@email.com"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              autoFocus
              autoComplete="email"
            />
            <input
              className="input"
              type="password"
              placeholder={mode === 'signup' ? 'Senha (mín. 6 caracteres)' : 'Senha'}
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            />

            {error && (
              <div style={{
                padding: '0.75rem 1rem',
                background: 'rgba(239,68,68,0.1)',
                border: '1px solid rgba(239,68,68,0.2)',
                borderRadius: 'var(--radius-md)',
                fontSize: '0.875rem',
                color: '#fca5a5',
              }}>
                {error}
              </div>
            )}

            {successMsg && (
              <div style={{
                padding: '0.75rem 1rem',
                background: 'rgba(16,185,129,0.1)',
                border: '1px solid rgba(16,185,129,0.2)',
                borderRadius: 'var(--radius-md)',
                fontSize: '0.875rem',
                color: '#6ee7b7',
              }}>
                {successMsg}
              </div>
            )}

            <button
              type="submit"
              className="btn-primary"
              disabled={loading}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                marginTop: '0.25rem',
              }}
            >
              {loading
                ? <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Carregando...</>
                : mode === 'login' ? 'Entrar' : 'Criar Conta'
              }
            </button>
          </form>
        </div>
      </motion.div>
    </div>
  );
}
