import React from 'react';
import { Shield } from 'lucide-react';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg';
}

export const Logo: React.FC<LogoProps> = ({ size = 'md' }) => {
  const iconBox = size === 'sm' ? 'w-8 h-8 rounded-lg' : size === 'lg' ? 'w-11 h-11 rounded-xl' : 'w-9 h-9 rounded-xl';
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${iconBox} bg-gradient-to-br from-vault-violet via-vault-blue to-vault-cyan p-[1.5px] shadow-glow`}
      >
        <div className="w-full h-full rounded-[inherit] bg-navy-950/90 flex items-center justify-center">
          <Shield className={size === 'sm' ? 'w-4 h-4 text-cyan-300' : 'w-5 h-5 text-cyan-300'} />
        </div>
      </div>
      <span className={`${textSize} font-bold tracking-tight text-white`}>
        Drop<span className="gradient-text">Vault</span>
      </span>
    </div>
  );
};
