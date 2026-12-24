import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Gera /licencas.txt: MIT, ISC e OFL exigem que o aviso acompanhe o que é distribuído. */
export function licenses() {
  return {
    name: 'investia-licenses',
    apply: 'build',
    generateBundle() {
      const { packages } = JSON.parse(readFileSync('package-lock.json', 'utf8'));
      // o CSS base do Tailwind vai para o site, embora ele seja ferramenta de build
      const shipped = Object.entries(packages)
        .filter(([path, pkg]) => path && (!pkg.dev || path === 'node_modules/tailwindcss'));
      const parts = shipped.map(([path, pkg]) => {
        const file = readdirSync(path).find((f) => /^(licen[cs]e|copying)/i.test(f));
        const text = file ? readFileSync(join(path, file), 'utf8').trim() : `Licença: ${pkg.license ?? 'não informada'}`;
        return `${path.replace(/^.*node_modules\//, '')} ${pkg.version} (${pkg.license ?? 'ver texto'})\n\n${text}`;
      });
      this.emitFile({
        type: 'asset',
        fileName: 'licencas.txt',
        source: `O InvestIA usa os componentes de código aberto abaixo.\n\n${parts.join(`\n\n${'-'.repeat(72)}\n\n`)}\n`,
      });
    },
  };
}
