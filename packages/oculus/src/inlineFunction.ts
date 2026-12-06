import { MarkdownPostProcessorContext, MarkdownRenderChild } from "obsidian";
import type OculusPlugin from "./module";
import { parseOculusInline, pickInlineItem } from "./parseInline";
import { resolveGalleryItems } from "./resolveSources";
import { resetDeferredMediaLoader } from "./views/deferredMedia";
import {
	createMediaTile,
	openGalleryItem,
	renderErrorPanel,
	renderWarningPanel,
} from "./views/renderGallery";

export class InlineOculusFunction extends MarkdownRenderChild {
	private plugin: OculusPlugin;
	private sourceText: string;

	constructor(container: HTMLElement, plugin: OculusPlugin, sourceText: string) {
		super(container);
		this.plugin = plugin;
		this.sourceText = sourceText;
	}

	onload(): void {
		void this.render();
	}

	async render(): Promise<void> {
		const el = this.containerEl;
		resetDeferredMediaLoader(this);
		el.empty();
		el.addClass("mg-inline");

		const result = parseOculusInline(this.sourceText);
		if (!result.ok) {
			el.addClass("mg-inline-error");
			el.setText(result.message);
			return;
		}

		const { items, warnings } = await resolveGalleryItems(
			this.plugin.app,
			result.parsed.block,
			this.plugin.settings,
		);

		if (warnings.length > 0) {
			renderWarningPanel(el, warnings.map((w) => w.message));
		}

		const item = pickInlineItem(items);
		if (!item) {
			renderErrorPanel(el, ["No media resolved for this Oculus inline."], { append: true });
			return;
		}

		// Render like ordinary note media (natural aspect, space-constrained) — not a gallery thumb tile.
		const host = el.createSpan({ cls: "mg-inline-host" });
		const tile = createMediaTile(
			host,
			item,
			{ ...this.plugin.settings, showCaptions: false },
			() => {
				void openGalleryItem(this.plugin.app, [item], 0, this.plugin.settings);
			},
			0,
			this,
		);
		tile.addClass("mg-inline-media");
	}
}

function processInlineCodeElement(
	codeEl: HTMLElement,
	ctx: MarkdownPostProcessorContext,
	plugin: OculusPlugin,
): void {
	if (codeEl.dataset.mgInlineProcessed === "1") return;
	if (codeEl.closest("pre")) return;

	const text = codeEl.innerText ?? "";
	const probe = parseOculusInline(text);
	if (!probe.ok && probe.notInline) return;

	codeEl.dataset.mgInlineProcessed = "1";

	const host = document.createElement("span");
	host.className = "mg-inline";
	codeEl.replaceWith(host);

	const child = new InlineOculusFunction(host, plugin, text);
	ctx.addChild(child);
	plugin.registerRefreshable(child);
}

/** Reading-view postprocessor for `` `oculus {TYPE:source}` ``. */
export function registerInlineOculusFunction(plugin: OculusPlugin): void {
	plugin.host.registerMarkdownPostProcessor((element, ctx) => {
		for (const codeEl of element.findAll("code")) {
			processInlineCodeElement(codeEl, ctx, plugin);
		}
	});
}
