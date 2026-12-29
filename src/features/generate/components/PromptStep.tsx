import { ChevronDown, Dices, RotateCcw, Sparkles } from 'lucide-react';
import type { ParamSpec } from '../../../types/catalog.ts';
import { cn } from '../../../utils/cn.ts';
import { AUDIO_BASIC_PARAMS, AUDIO_EXTRA_PARAMS } from '../../../utils/audio.ts';
import { AudioControls } from './AudioControls.tsx';

const EXAMPLES = [
  'Um gato astronauta flutuando sobre a lua, luz suave, câmera lenta',
  'Xícara de café fumegante numa mesa de madeira ao amanhecer, close elegante',
  'Cidade futurista chuvosa à noite, reflexos de neon na rua, plano aberto',
  'Onça-pintada caminhando devagar pela mata, luz dourada da manhã',
];

const AUDIO_EXAMPLES = [
  'Olá! Bem-vindo ao Estúdio Local. Hoje vamos criar uma narração cheia de personalidade — com voz, emoção e pausas ajustáveis.',
  'Você sabia? Uma xícara de café bem passado pode mudar o seu dia. E este é só o começo da nossa história.',
  'Atenção, atenção! Oferta especial só hoje: leve dois e ganhe o terceiro. Corre que é por tempo limitado!',
  'Era uma vez uma pequena cidade no interior do Brasil, onde as noites eram silenciosas e as estrelas pareciam mais perto do chão.',
];

export function PromptStep({
  prompt,
  negativePrompt,
  maxChars,
  promptRequired,
  supportsNegative,
  advancedOpen,
  onToggleAdvanced,
  advanced,
  onChangeAdvanced,
  supportsSeed,
  supportsSteps,
  stepsSpec,
  quantizationSpec,
  audioMode = false,
  audioSpecs = [],
  audioValues = {},
  onChangeAudioParam,
  onChangePrompt,
  onChangeNegative,
  enhancing = false,
  onEnhance,
}: {
  enhancing?: boolean;
  onEnhance?: () => void;
  prompt: string;
  negativePrompt: string;
  maxChars: number;
  promptRequired: boolean;
  supportsNegative: boolean;
  advancedOpen: boolean;
  onToggleAdvanced: () => void;
  advanced: { seed: string; steps: string; quantization: string };
  onChangeAdvanced: (patch: Partial<{ seed: string; steps: string; quantization: string }>) => void;
  supportsSeed: boolean;
  supportsSteps: boolean;
  stepsSpec?: ParamSpec | undefined;
  quantizationSpec?: ParamSpec | undefined;
  audioMode?: boolean;
  audioSpecs?: ParamSpec[];
  audioValues?: Record<string, string>;
  onChangeAudioParam?: (name: string, value: string) => void;
  onChangePrompt: (value: string) => void;
  onChangeNegative: (value: string) => void;
}) {
  const overLimit = prompt.length > maxChars;
  const supportsQuantization = Boolean(quantizationSpec);
  const quantizationValue = advanced.quantization ?? '';
  const basicAudioSpecs = audioSpecs.filter((spec) => (AUDIO_BASIC_PARAMS as readonly string[]).includes(spec.name));
  const extraAudioSpecs = audioSpecs.filter((spec) => (AUDIO_EXTRA_PARAMS as readonly string[]).includes(spec.name));
  const extraAudioChanged = extraAudioSpecs.filter((spec) => (audioValues[spec.name] ?? '') !== '').length;
  const advancedCount = audioMode
    ? extraAudioChanged
    : (negativePrompt.trim() && supportsNegative ? 1 : 0) +
      (advanced.seed.trim() ? 1 : 0) +
      (advanced.steps.trim() ? 1 : 0) +
      (supportsQuantization && quantizationValue.trim() ? 1 : 0);

  const examples = audioMode ? AUDIO_EXAMPLES : EXAMPLES;
  const fillExample = () => {
    const next = examples[Math.floor(Math.random() * examples.length)] ?? examples[0] ?? '';
    onChangePrompt(next);
  };
  const setAudio = (name: string, value: string) => onChangeAudioParam?.(name, value);

  return (
    <div className="space-y-3">
      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label htmlFor="prompt-box" className="text-xs font-medium text-muted">
            {audioMode ? 'Texto da narração' : 'Prompt'}{' '}
            {promptRequired ? (
              <span className="text-[10px] font-semibold uppercase tracking-wide text-warning">obrigatório</span>
            ) : (
              <span className="text-[10px] text-faint">opcional neste modo</span>
            )}
          </label>
          <div className="flex flex-wrap items-center gap-3">
            {onEnhance ? (
              <button
                type="button"
                onClick={onEnhance}
                disabled={enhancing || prompt.trim() === ''}
                title={
                  audioMode
                    ? 'Reescreve o texto com pontuação expressiva (LLM local; nuvem só se você configurou uma chave; senão, ajuste automático)'
                    : 'Reescreve o prompt com mais detalhes visuais (LLM local; nuvem só se você configurou uma chave; senão, sugestão automática)'
                }
                className="inline-flex items-center gap-1 text-[11px] font-medium text-accent hover:underline disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Sparkles className={cn('size-3.5', enhancing && 'animate-pulse')} aria-hidden="true" />
                {enhancing ? 'Melhorando…' : audioMode ? 'Melhorar texto' : 'Melhorar prompt'}
              </button>
            ) : null}
            <button type="button" onClick={fillExample} className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline">
              <Dices className="size-3.5" aria-hidden="true" /> Usar exemplo
            </button>
          </div>
        </div>
        <textarea
          id="prompt-box"
          value={prompt}
          onChange={(event) => onChangePrompt(event.target.value)}
          rows={6}
          placeholder={
            audioMode
              ? 'Ex.: Olá! Bem-vindo ao Estúdio Local. Hoje vamos criar uma narração cheia de personalidade…'
              : 'Ex.: Um gato astronauta flutuando sobre a lua, luz suave, câmera lenta…'
          }
          className={cn(
            'w-full resize-y rounded-xl border bg-surface-2 px-3.5 py-3 text-sm text-ink placeholder:text-faint transition-colors focus:outline-none focus:ring-2 focus:ring-primary/30',
            overLimit ? 'border-danger' : 'border-line-strong focus:border-primary',
          )}
          aria-describedby="prompt-counter"
          aria-invalid={overLimit}
        />
        <div id="prompt-counter" className={cn('mt-1 flex justify-between font-mono text-[11px]', overLimit ? 'text-danger' : 'text-faint')}>
          <span>
            {audioMode
              ? 'Frases terminam em . ! ? …; parágrafos (linha em branco) ganham uma pausa maior.'
              : 'Quanto mais específico o prompt, mais perto do que você quer.'}
          </span>
          <span>
            {prompt.length}/{maxChars}
          </span>
        </div>
      </div>

      {audioMode && basicAudioSpecs.length > 0 ? (
        <AudioControls
          specs={basicAudioSpecs}
          values={audioValues}
          onChange={setAudio}
          header="Voz e emoção"
          hint="A emoção é aplicada por ritmo, tom, expressividade e dinâmica — o texto continua sendo falado com clareza."
        />
      ) : null}

      <div className="rounded-xl border border-line bg-surface-2/40">
        <button
          type="button"
          onClick={onToggleAdvanced}
          aria-expanded={advancedOpen}
          className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-xs font-semibold text-muted transition-colors hover:text-ink"
        >
          <span className="flex items-center gap-2">
            {audioMode ? 'Avançado (tom, volume e pausas)' : 'Avançado'}
            {advancedCount > 0 ? (
              <span className="rounded-full bg-primary-soft px-1.5 py-0.5 text-[10px] font-bold text-primary">{advancedCount} alterado(s)</span>
            ) : (
              <span className="text-[10px] font-normal text-faint">(opcional)</span>
            )}
          </span>
          <ChevronDown className={cn('size-4 transition-transform', advancedOpen && 'rotate-180')} aria-hidden="true" />
        </button>

        {advancedOpen && audioMode ? (
          <div className="space-y-3 border-t border-line px-3.5 py-3">
            <AudioControls specs={extraAudioSpecs} values={audioValues} onChange={setAudio} />
            <div className="flex flex-wrap items-center justify-between gap-2">
              {extraAudioChanged > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    for (const spec of extraAudioSpecs) setAudio(spec.name, '');
                  }}
                  className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted hover:text-ink"
                >
                  <RotateCcw className="size-3.5" aria-hidden="true" /> Voltar aos padrões
                </button>
              ) : (
                <span />
              )}
              <span className="text-[11px] text-faint">Dica: pontuação (!, ?, …) e parágrafos ajudam a dar ênfase e ritmo à narração.</span>
            </div>
          </div>
        ) : null}

        {advancedOpen && !audioMode ? (
          <div className="space-y-3 border-t border-line px-3.5 py-3">
            <div>
              <label htmlFor="negative-prompt" className="mb-1 block text-xs font-medium text-muted">
                Prompt negativo
              </label>
              {supportsNegative ? (
                <textarea
                  id="negative-prompt"
                  value={negativePrompt}
                  onChange={(event) => onChangeNegative(event.target.value)}
                  rows={2}
                  placeholder="O que evitar: borrão, texto, distorções…"
                  className="w-full resize-y rounded-lg border border-line-strong bg-surface-2 px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              ) : (
                <p className="rounded-lg border border-dashed border-line px-3 py-2 text-[11px] text-faint">
                  Este modelo não usa prompt negativo.
                </p>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {supportsSeed ? (
                <div>
                  <label htmlFor="seed-input" className="mb-1 block text-xs font-medium text-muted">
                    Seed
                  </label>
                  <input
                    id="seed-input"
                    value={advanced.seed}
                    onChange={(event) => onChangeAdvanced({ seed: event.target.value.replace(/[^\d]/g, '') })}
                    inputMode="numeric"
                    placeholder="Aleatória"
                    className="h-9 w-full rounded-lg border border-line-strong bg-surface-2 px-3 font-mono text-sm text-ink placeholder:font-sans placeholder:text-faint focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                  <p className="mt-1 text-[11px] text-faint">Vazio = o servidor sorteia e devolve no take.</p>
                </div>
              ) : null}

              {supportsSteps ? (
                <div>
                  <label htmlFor="steps-input" className="mb-1 block text-xs font-medium text-muted">
                    {stepsSpec?.label ?? 'Passos'}
                  </label>
                  <input
                    id="steps-input"
                    value={advanced.steps}
                    onChange={(event) => onChangeAdvanced({ steps: event.target.value.replace(/[^\d]/g, '') })}
                    inputMode="numeric"
                    placeholder={stepsSpec?.default !== undefined ? String(stepsSpec.default) : 'Padrão'}
                    className="h-9 w-full rounded-lg border border-line-strong bg-surface-2 px-3 font-mono text-sm text-ink placeholder:font-sans placeholder:text-faint focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                  {stepsSpec?.min !== undefined && stepsSpec?.max !== undefined ? (
                    <p className="mt-1 text-[11px] text-faint">
                      Faixa: {stepsSpec.min}–{stepsSpec.max}
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>

            {supportsQuantization && quantizationSpec ? (
              <div>
                <label htmlFor="quantization-select" className="mb-1 block text-xs font-medium text-muted">
                  {quantizationSpec.label}
                </label>
                <select
                  id="quantization-select"
                  value={quantizationValue}
                  onChange={(event) => onChangeAdvanced({ quantization: event.target.value })}
                  className="h-9 w-full rounded-lg border border-line-strong bg-surface-2 px-3 text-sm text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
                >
                  <option value="">
                    Padrão do modelo (
                    {String(quantizationSpec.default ?? quantizationSpec.options?.[0] ?? 'auto') === 'auto'
                      ? 'Automático'
                      : `${String(quantizationSpec.default ?? quantizationSpec.options?.[0] ?? 'auto')} bits`}
                    )
                  </option>
                  {(quantizationSpec.options ?? []).map((option) => (
                    <option key={String(option)} value={String(option)}>
                      {quantizationSpec.labels?.[String(option)] ??
                        (String(option) === 'auto' ? 'Automático (melhor que couber)' : `${String(option)} bits`)}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-faint">
                  {quantizationSpec.description ??
                    'Memória estilo LM Studio: o runtime tenta GPU → GPU parcial → RAM e reduz os bits (16/8/4/2/1) para caber.'}
                </p>
              </div>
            ) : null}

            {advancedCount > 0 ? (
              <button
                type="button"
                onClick={() => {
                  onChangeAdvanced({ seed: '', steps: '', quantization: '' });
                  onChangeNegative('');
                }}
                className="inline-flex items-center gap-1.5 text-[11px] font-medium text-muted hover:text-ink"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" /> Limpar ajustes avançados
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default PromptStep;
