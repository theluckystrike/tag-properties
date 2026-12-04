import { PluginSettingTab, type App, type Notice, type SettingDefinitionItem, type Setting } from 'obsidian';
import { sponsorUrl } from './license/index';
import { sponsorsSettingItems, redrawKeepFocus, proNoticeKind, renderProValueCard } from './license/github-obsidian';
import type TagPropertiesPlugin from './main';
import { PRO_CORE, PRO_SEVERAL, PRO_UI, SPONSORS, proNotice } from './pro';
import { activeProperties } from './tags';
import { helloSettingItems } from './hello/settings';

export interface TagPropertiesSettings { properties: string; includeCore: boolean }
export const DEFAULT_SETTINGS: TagPropertiesSettings = { properties: 'topics', includeCore: false };
export function normalizeSettings(saved: Partial<TagPropertiesSettings> | null | undefined): TagPropertiesSettings {
	const data = saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
	return { properties: typeof data.properties === 'string' ? data.properties : 'topics', includeCore: data.includeCore === true };
}
export class TagPropertiesSettingTab extends PluginSettingTab {
	constructor(app: App, private readonly host: TagPropertiesPlugin) { super(app, host); }
	getSettingDefinitions(): SettingDefinitionItem[] {
		// The product rows, then the "More from NoteMods" card (packages/hello).
		return [...this.productSettingDefinitions(), ...helloSettingItems()];
	}

	productSettingDefinitions(): SettingDefinitionItem[] {
		return [
			{ name: 'Tag properties', desc: 'Comma-separated list property names. Free uses the first name. Pro uses all names. The core tags property is separate.', control: { type: 'text', key: 'properties', defaultValue: 'topics' } },
			{ name: 'Include core tags', desc: 'Pro combines core and custom tags in this plugin’s view. The core tag pane is unchanged.', control: { type: 'toggle', key: 'includeCore', defaultValue: false } },
			...(!this.host.isPro() ? [{ name: 'Pro offer', render: (setting) => {
				setting.descEl.createEl('a', { text: '$29 once or $9 a month', href: sponsorUrl({ ...SPONSORS, source: 'tag-properties' }) });
			} } satisfies SettingDefinitionItem] : []),
			{
				name: 'Pro catalog value',
				visible: () => !this.host.pro || proNoticeKind(this.host.pro) === 'pitch',
				render: (setting: Setting) => {
					setting.settingEl.empty();
					renderProValueCard(setting.settingEl, {
						pluginId: 'tag-properties',
						surface: 'settings',
						detail: PRO_UI.proSummary,
						proFeatures: [
							'Browse multiple custom list properties together in one tag view',
							'Combine built-in core tags and body hashtags with custom properties',
							'Keep distinct note counts and Bases filters across every configured property',
						],
					});
				},
			},
			...(this.host.pro ? sponsorsSettingItems(this.host.pro, PRO_UI) : []),
		];
	}
	/** The last Pro notice of this tab. A second notice does not show while it is open. */
	private notice: Notice | null = null;
	private refuse(lead: string): void { if (!this.notice?.messageEl.isConnected) this.notice = proNotice(lead); }

	getControlValue(key: string): unknown {
		// A free user sees the value in effect: core tags are not in the view. The stored choice stays for Pro.
		if (key === 'includeCore' && !this.host.isPro()) return false;
		return super.getControlValue(key);
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		if (key === 'includeCore' && !this.host.isPro()) {
			// A free user selected a Pro toggle: tell how to get Pro and save nothing. Move the focus out, then draw the
			// tab again, so the toggle shows off (Obsidian does not draw a focused control again).
			this.refuse(PRO_CORE);
			redrawKeepFocus(this);
			return;
		}
		await super.setControlValue(key, value);
		// The first tag property is free and saves. More names need Pro: tell a free user once while the notice shows.
		if (key === 'properties' && !this.host.isPro() && activeProperties(value, true).length > 1) this.refuse(PRO_SEVERAL);
		this.host.refresh();
	}
}
