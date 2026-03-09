
import React, { useState } from 'react';
import { auth } from '../firebase';
// Use namespace import to resolve "no exported member" errors
import * as firebaseAuth from 'firebase/auth';
import { useNavigate } from 'react-router-dom';
// Fix: Added Loader2 to imports from lucide-react
import { Bot, LogIn, UserPlus, CheckCircle, Loader2 } from 'lucide-react';

export const Login: React.FC = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isLogin) {
        // Use auth methods from namespace
        await firebaseAuth.signInWithEmailAndPassword(auth, email, password);
      } else {
        const userCred = await firebaseAuth.createUserWithEmailAndPassword(auth, email, password);
        await firebaseAuth.updateProfile(userCred.user, { displayName: name });
      }
      navigate('/');
    } catch (err: any) {
      if (err.code === 'auth/invalid-credential') {
        setError('E-mail ou senha incorretos. Verifique suas credenciais.');
      } else {
        setError('Ocorreu um erro. Tente novamente em instantes.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] p-6">
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-indigo-500"></div>
      
      <div className="max-w-md w-full animate-in fade-in zoom-in-95 duration-500">
        <div className="bg-white p-10 rounded-[2.5rem] shadow-2xl border border-slate-100 relative overflow-hidden">
          <div className="absolute -top-10 -right-10 w-40 h-40 bg-indigo-50 rounded-full blur-3xl opacity-50"></div>
          
          <div className="text-center mb-10 relative">
            <div className="inline-flex items-center justify-center p-5 bg-indigo-600 text-white rounded-[1.5rem] mb-6 shadow-xl shadow-indigo-100 ring-8 ring-indigo-50">
              <Bot size={40} />
            </div>
            <h1 className="text-4xl font-black text-slate-900 tracking-tight">AgendAI</h1>
            <p className="text-slate-400 mt-2 font-medium">A inteligência que escala o seu negócio.</p>
          </div>

          {error && (
            <div className="mb-8 p-4 bg-red-50 text-red-600 rounded-2xl text-xs font-bold border border-red-100 animate-in slide-in-from-top-2">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {!isLogin && (
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1.5">Nome da Empresa</label>
                <input
                  required
                  type="text"
                  className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 focus:bg-white transition-all text-sm font-medium"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder="Ex: Clínica Bem Estar"
                />
              </div>
            )}
            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1.5">E-mail Corporativo</label>
              <input
                required
                type="email"
                className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 focus:bg-white transition-all text-sm font-medium"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="nome@empresa.com"
              />
            </div>
            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1.5">Sua Senha</label>
              <input
                required
                type="password"
                className="w-full px-5 py-4 bg-slate-50 border border-slate-200 rounded-2xl outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 focus:bg-white transition-all text-sm font-medium"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
            
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-4.5 rounded-2xl font-black text-sm flex items-center justify-center gap-3 transition-all shadow-xl shadow-indigo-100 disabled:opacity-50 active:scale-[0.98] mt-4"
            >
              {loading ? (
                <Loader2 className="animate-spin" size={20} />
              ) : isLogin ? (
                <><LogIn size={20}/> Acessar Painel</>
              ) : (
                <><UserPlus size={20}/> Criar Minha Conta</>
              )}
            </button>
          </form>

          <div className="mt-10 text-center pt-8 border-t border-slate-50">
            <p className="text-slate-400 text-xs font-medium">
              {isLogin ? 'Novo por aqui?' : 'Já é nosso parceiro?'}
              <button
                onClick={() => setIsLogin(!isLogin)}
                className="ml-2 text-indigo-600 font-black hover:text-indigo-700 transition-colors"
              >
                {isLogin ? 'Cadastre sua clínica' : 'Fazer login agora'}
              </button>
            </p>
          </div>
        </div>

        <div className="mt-8 flex items-center justify-center gap-6 opacity-40 grayscale hover:grayscale-0 transition-all duration-700">
           <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-tighter text-slate-400">
             <CheckCircle size={12} /> Segurança Bancária
           </div>
           <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-tighter text-slate-400">
             <CheckCircle size={12} /> IA Certificada
           </div>
        </div>
      </div>
    </div>
  );
};
