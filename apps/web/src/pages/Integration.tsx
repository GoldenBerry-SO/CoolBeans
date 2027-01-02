// ABOUTME: Product Integration view (issue #61) — real config, public keys, endpoints, and
// ABOUTME: pre-filled SDK snippets, all copy-to-clipboard. Nothing secret: the key is the credential.

import { Link, useParams } from '@tanstack/react-router';
import { clsx } from 'clsx';
import { useEffect, useId, useState } from 'react';
import { Dialog } from '../components/Dialog.js';
import { Card, CardHeader, EmptyState, SecondaryButton } from '../components/ui.js';
import {
	agentPrompt,
	briefUrl,
	buildSnippets,
	configFacts,
	guideUrl,
	publicEndpoints,
	type SnippetTarget,
} from '../lib/integration.js';
import { useProductPubkeys, useProducts } from '../lib/queries.js';

/** Remount on a value change so a late clipboard result can't label another snippet. */
function CopyButton({ text, label }: { text: string; label: string }) {
	return <CopyValue key={text} text={text} label={label} />;
}

function CopyValue({ text, label }: { text: string; label: string }) {
	const tip = useId();
	const [state, setState] = useState<'idle' | 'pending' | 'copied' | 'manual'>('idle');

	useEffect(() => {
		if (state !== 'copied') return;
		const reset = window.setTimeout(() => setState('idle'), 1600);
		return () => window.clearTimeout(reset);
	}, [state]);

	async function copy() {
		if (state === 'pending') return;
		setState('pending');
		try {
			await navigator.clipboard.writeText(text);
			setState('copied');
		} catch {
			setState('manual');
		}
	}

	return (
		<>
			<SecondaryButton className="shrink-0 px-2.5 py-[5px] text-[11.5px]" onClick={copy}>
				<span aria-live="polite">
					{state === 'copied' ? 'Copied' : state === 'pending' ? 'Copying…' : 'Copy'}
					<span className="sr-only"> {label}</span>
				</span>
			</SecondaryButton>
			{state === 'manual' ? (
				<Dialog title="Copy by hand" onClose={() => setState('idle')}>
					<textarea
						aria-describedby={tip}
						readOnly
						aria-label={label}
						rows={Math.min(10, Math.max(3, text.split('\n').length))}
						onFocus={(event) => event.currentTarget.select()}
						value={text}
						className="min-h-[52px] w-full resize-y rounded-[7px] border border-ink/14 bg-card p-[10px] font-mono text-[16px] text-ink sm:text-[13px]"
					/>
					<div className="flex shrink-0 items-center justify-between gap-2">
						<p className="m-0 text-[14px] text-ink-body" id={tip}>
							Select the text and choose Copy.
						</p>
						<SecondaryButton onClick={() => setState('idle')}>Close</SecondaryButton>
					</div>
				</Dialog>
			) : null}
		</>
	);
}

function Command({ text, label }: { text: string; label: string }) {
	return (
		<div className="mb-2 flex flex-wrap items-center gap-2 rounded-[7px] bg-track p-2 pl-3">
			<code className="min-w-0 flex-[1_1_15rem] text-balance font-mono text-[12.5px]">{text}</code>
			<CopyButton text={text} label={label} />
		</div>
	);
}

/** A labelled copyable value row. */
function CopyRow({
	label,
	value,
	hint,
	mono,
}: {
	label: string;
	value: string;
	hint?: string;
	mono?: boolean;
}) {
	return (
		<div className="flex items-start gap-3 border-ink/5 border-b px-[18px] py-[13px] last:border-b-0">
			<div className="min-w-0 flex-1">
				<div className="font-medium text-[12px] text-ink-muted">{label}</div>
				<div className={clsx('mt-1 break-words text-[13.5px]', mono && 'font-mono text-[12.5px]')}>
					{value}
				</div>
				{hint ? <div className="mt-1 text-[11.5px] text-ink-faint">{hint}</div> : null}
			</div>
			<CopyButton text={value} label={label} />
		</div>
	);
}

export function IntegrationPage() {
	const { slug } = useParams({ strict: false }) as { slug: string };
	const products = useProducts();
	const pubkeys = useProductPubkeys(slug ?? '');
	const [target, setTarget] = useState<SnippetTarget>('node');

	if (products.isLoading) return <EmptyState>Loading…</EmptyState>;
	const product = products.data?.find((p) => p.slug === slug);
	if (!product) return <EmptyState>No product with that slug.</EmptyState>;

	// The console is served same-origin as the API on both cloud and self-host, so where
	// the operator reached this page is exactly the base URL their app should call.
	const baseUrl = window.location.origin;
	const keys = pubkeys.data ?? {};
	const snippets = buildSnippets(product, baseUrl, keys);
	const active = snippets.find((s) => s.target === target) ?? snippets[0];
	const facts = configFacts(product, baseUrl);
	const endpoints = publicEndpoints(product);
	const keyEntries = Object.entries(keys);

	return (
		<div className="cbin min-w-0 max-w-[1020px] [overflow-wrap:anywhere]">
			<Link
				to="/products"
				className="mb-4 inline-flex items-center gap-1.5 text-[12.5px] text-ink-muted hover:text-ink"
			>
				← All products
			</Link>

			<div className="mb-[22px]">
				<h1 className="m-0 font-semibold text-[22px] tracking-[-0.01em]">{product.name}</h1>
				<p className="mt-[7px] mb-0 text-[13px] text-ink-muted">
					Use these public settings to add licence checks to your app. Keep customer keys private.
				</p>
			</div>

			<Card className="mb-4 px-[18px] py-4">
				<div className="mb-2 flex flex-wrap items-center gap-2">
					<span className="font-semibold text-[13px]">Hand this to your coding agent</span>
					<a
						href={briefUrl(baseUrl, product.slug)}
						target="_blank"
						rel="noreferrer"
						className="text-[11.5px] text-ink-muted underline hover:text-ink"
					>
						brief ↗
					</a>
					<a
						href={guideUrl(baseUrl)}
						target="_blank"
						rel="noreferrer"
						className="text-[11.5px] text-ink-muted underline hover:text-ink"
					>
						guide ↗
					</a>
					<div className="ml-auto">
						<CopyButton text={agentPrompt(product, baseUrl)} label="agent prompt" />
					</div>
				</div>
				<p className="mt-0 mb-3 text-[12.5px] text-ink-muted leading-[1.55]">
					Paste this into Claude Code, Cursor, or any coding agent. It fetches the hosted brief and
					SDK guide and wires {product.name} in for you.
				</p>
				<div>
					{/* Prose wraps, unlike the code snippets below: an agent prompt read sideways
					    through a horizontal scrollbar is a prompt nobody reviews (#95). The copy
					    button carries the raw text, so wrapping is display-only. */}
					<pre className="m-0 whitespace-pre-wrap break-words rounded-[9px] bg-track p-4 font-mono text-[12.5px] text-ink-body leading-[1.6]">
						<code>{agentPrompt(product, baseUrl)}</code>
					</pre>
				</div>
			</Card>

			<div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[1fr_1fr]">
				<Card className="overflow-hidden">
					<CardHeader title="Config" />
					{facts.map((f) => (
						<CopyRow key={f.label} label={f.label} value={f.value} hint={f.hint} mono={f.mono} />
					))}
				</Card>

				<Card className="overflow-hidden">
					<CardHeader
						title="Public keys"
						action={<span className="font-mono text-[12px] text-ink-muted">ed25519</span>}
					/>
					{keyEntries.length ? (
						keyEntries.map(([kid, key]) => (
							<CopyRow key={kid} label={`kid ${kid}`} value={key} mono />
						))
					) : (
						<EmptyState>
							No signing keys yet — the SDK fetches them by licence key on the first open(). They
							appear here once a licence has been validated.
						</EmptyState>
					)}
				</Card>
			</div>

			<Card className="mt-4 overflow-hidden">
				<div className="flex flex-wrap items-center justify-between gap-3 border-ink/8 border-b px-[18px] py-4">
					<h2 className="m-0 font-semibold text-[13px]">Install and code</h2>
					<fieldset className="m-0 flex min-w-0 flex-wrap gap-1.5 border-none p-0">
						<legend className="sr-only">App platform</legend>
						{snippets.map((s) => (
							<button
								key={s.target}
								type="button"
								aria-pressed={s.target === active.target}
								onClick={() => setTarget(s.target)}
								className={clsx(
									'cursor-pointer rounded-[7px] px-2.5 py-[7px] font-medium text-[12px]',
									s.target === active.target
										? 'bg-ink text-card'
										: 'bg-track text-ink-body hover:text-ink',
								)}
							>
								{s.label}
							</button>
						))}
					</fieldset>
				</div>
				<div className="px-[18px] py-4 text-[13px] leading-[1.55]">
					{active.build ? (
						<>
							<h3 className="m-0 font-semibold">Build the SDK</h3>
							<p className="mt-1 mb-3 text-ink-body">
								While{' '}
								<a
									href="https://github.com/GoldenBerry-SO/CoolBeans/issues/123"
									target="_blank"
									rel="noreferrer"
									className="underline"
								>
									npm publication
								</a>{' '}
								is pending, run these commands in order at the root of a separate checkout of{' '}
								<a
									href="https://github.com/GoldenBerry-SO/CoolBeans"
									target="_blank"
									rel="noreferrer"
									className="underline"
								>
									Cool Beans
								</a>
								. You’ll need Node.js 22.13+ and pnpm 11.14.0.
							</p>
							{active.build.map((command, index) => (
								<Command key={command} text={command} label={`build command ${index + 1}`} />
							))}
							<h3 className="mt-5 mb-0 font-semibold">Install in your app</h3>
							<p className="mt-1 mb-3 text-ink-body">
								Copy the .tgz file from <code>packages/sdk/</code> to a <code>vendor/</code> folder
								in your app. Run this command in your app’s root. If <code>pack</code> printed a
								different filename, use it here.
							</p>
						</>
					) : null}
					{active.install ? <Command text={active.install} label="install command" /> : null}
					{active.build ? (
						<p className="mt-1 mb-0 text-ink-muted">
							For <code>npm ci</code>, keep the archive, <code>package.json</code> and{' '}
							<code>package-lock.json</code> together in version control.
						</p>
					) : null}
					<div className="mt-5 mb-2 flex flex-wrap items-center justify-between gap-2">
						<h3 className="m-0 font-semibold">{active.label} example</h3>
						<CopyButton text={active.code} label={`${active.label} example`} />
					</div>
					<pre className="m-0 overflow-x-auto rounded-[9px] bg-track p-4 font-mono text-[12.5px] text-ink-body leading-[1.6]">
						<code>{active.code}</code>
					</pre>
				</div>
			</Card>

			<Card className="mt-4 overflow-hidden">
				<CardHeader title="Public endpoints your app calls" />
				{endpoints.map((e) => (
					<div
						key={e.path}
						className="flex items-start gap-3 border-ink/5 border-b px-[18px] py-3 last:border-b-0"
					>
						<span className="w-[46px] flex-none font-mono text-[11px] text-ink-muted">
							{e.method}
						</span>
						<div className="min-w-0 flex-1">
							<div className="break-all font-mono text-[12.5px]">{e.path}</div>
							<div className="mt-0.5 text-[11.5px] text-ink-faint">{e.what}</div>
						</div>
					</div>
				))}
			</Card>
		</div>
	);
}
