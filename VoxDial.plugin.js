/**
 * @name VoxDial
 * @author jvlpe
 * @version 0.3.0
 * @description Amplía el volumen de usuarios y directos en el menú de Discord. Rueda, porcentaje y botones rápidos.
 */
"use strict";
const NAME = "VoxDial", VERSION = "0.3.0";
const VOLUME = "AUDIO_SET_LOCAL_VOLUME", CONNECTION = "POST_CONNECTION_OPEN", SETTINGS = "USER_SETTINGS_PROTO_UPDATE";

module.exports = class VoxDial {
    constructor() {
        this.api = new BdApi(NAME);
        this.settings = this.api.Data.load("volumeOverrides") ?? {};
        this.maxVolumePercent = this.limitMaximum(this.api.Data.load("maxVolumePercent") ?? 1000);
        this.running = false;
        this.isPatched = false;
        this.diagnostics = {version: VERSION};
        this.statusElements = new Set();
        this.onConnectionOpen = () => { this.findAudioModules(); this.installHandler(); };
        this.onSettingsUpdate = () => this.dispatchSavedVolumes();
        this.EnhancedSlider = this.makeSliderComponent();
    }
    start() {
        if (this.running) return;
        this.running = true;
        this.controller = new AbortController();
        this.diagnostics = {version: VERSION, startedAt: new Date().toISOString(), menusSeen: 0, slidersFound: 0};
        if (BdApi.Plugins?.isEnabled?.("BetterVolume")) {
            this.record("conflict", "Desactiva BetterVolume para usar VoxDial.");
            this.api.UI.showToast("Desactiva BetterVolume para usar VoxDial.", {type: "warning"});
            return;
        }
        try {
            // The supported API handles stream menus and user menus alike.
            // It does not rely on the old user-volume hook/export.
            this.cancelMenus = BdApi.ContextMenu.patch(/./, tree => this.patchMenu(tree));
            this.diagnostics.menuPatchInstalled = true;
            this.findAudioModules();
            this.connectDispatcher();
            this.installHandler();
            this.record("started");
            this.waitForAudioModules();
        }
        catch (error) { this.record("start-error", error); }
    }
    stop() {
        this.running = false;
        this.controller?.abort();
        this.cancelMenus?.();
        this.cancelMenus = null;
        if (this.subscribedDispatcher) {
            this.subscribedDispatcher.unsubscribe(CONNECTION, this.onConnectionOpen);
            this.subscribedDispatcher.unsubscribe(SETTINGS, this.onSettingsUpdate);
            this.subscribedDispatcher = null;
        }
        if (this.isPatched && this.dispatcher?._subscriptions?.[VOLUME]?.has(this.wrappedHandler)) {
            this.dispatcher.unsubscribe(VOLUME, this.wrappedHandler);
            this.dispatcher.subscribe(VOLUME, this.originalHandler);
        }
        this.isPatched = false;
        this.record("stopped");
        this.statusElements.clear();
    }
    hasSource(value, fragment) {
        return typeof value === "function" && Function.prototype.toString.call(value).includes(fragment);
    }
    findAudioModules() {
        const W = BdApi.Webpack;
        this.dispatcher ??= W.getModule(m => typeof m?.dispatch === "function" && typeof m?.subscribe === "function" && typeof m?.unsubscribe === "function" && m?._subscriptions, {searchExports: true});
        this.mediaStore ??= W.getStore?.("MediaEngineStore") ?? W.getModule(m => typeof m?.getLocalVolume === "function", {searchExports: true});
        this.mediaActions ??= W.getModule(m => typeof m?.setLocalVolume === "function", {searchExports: true});
        if (this.audioConvert) return;
        const named = W.getModule(m => typeof m?.amplitudeToPerceptual === "function" && typeof m?.perceptualToAmplitude === "function", {searchExports: true});
        if (named) { this.audioConvert = named; return; }
        // Discord minifies these names. Resolve the paired functions by source,
        // using the same identifying expressions as the installed BetterVolume.
        const module = W.getModule(m => m && typeof m === "object" &&
            Object.values(m).some(v => this.hasSource(v, "Math.log10")) &&
            Object.values(m).some(v => this.hasSource(v, "Math.pow(10")), {searchExports: true});
        if (module) this.audioConvert = {
            amplitudeToPerceptual: Object.values(module).find(v => this.hasSource(v, "Math.log10")),
            perceptualToAmplitude: Object.values(module).find(v => this.hasSource(v, "Math.pow(10"))
        };
    }
    connectDispatcher() {
        if (!this.dispatcher || this.subscribedDispatcher) return;
        this.dispatcher.subscribe(CONNECTION, this.onConnectionOpen);
        this.dispatcher.subscribe(SETTINGS, this.onSettingsUpdate);
        this.subscribedDispatcher = this.dispatcher;
    }
    waitForAudioModules() {
        const signal = this.controller.signal;
        const missing = [];
        if (!this.dispatcher) missing.push(m => typeof m?.dispatch === "function" && typeof m?.subscribe === "function" && m?._subscriptions);
        if (!this.audioConvert) missing.push(m => m && typeof m === "object" && Object.values(m).some(v => this.hasSource(v, "Math.log10")) && Object.values(m).some(v => this.hasSource(v, "Math.pow(10")));
        if (!this.isPatched) missing.push(m => typeof m?.actions?.[VOLUME] === "function");
        for (const filter of missing) {
            Promise.resolve(BdApi.Webpack.waitForModule(filter, {signal, searchExports: true})).then(() => {
                if (signal.aborted || !this.running) return;
                this.findAudioModules();
                this.connectDispatcher();
                this.installHandler();
                this.record("audio-ready");
            }).catch(error => { if (!signal.aborted) this.record("audio-error", error); });
        }
    }
    installHandler() {
        if (this.isPatched || !this.dispatcher || !this.audioConvert) return;
        const manager = BdApi.Webpack.getModule(m => typeof m?.actions?.[VOLUME] === "function", {searchExports: true});
        const original = manager?.actions?.[VOLUME];
        if (!original || !this.dispatcher._subscriptions?.[VOLUME]?.has(original)) return;
        this.originalHandler = original;
        this.wrappedHandler = action => this.handleVolumeAction(action);
        this.dispatcher.unsubscribe(VOLUME, original);
        this.dispatcher.subscribe(VOLUME, this.wrappedHandler);
        this.isPatched = true;
        this.dispatchSavedVolumes();
    }
    handleVolumeAction(action) {
        const {userId, context, volume} = action ?? {};
        if (!userId || !context || !Number.isFinite(volume)) return this.originalHandler(action);
        const nativeMax = this.audioConvert.perceptualToAmplitude(200);
        if (volume > nativeMax) {
            const isNew = !Object.prototype.hasOwnProperty.call(this.settings[userId] ?? {}, context);
            this.settings[userId] ??= {};
            if (this.settings[userId][context] !== volume) {
                this.settings[userId][context] = volume;
                this.api.Data.save("volumeOverrides", this.settings);
            }
            // Repeated capped syncs may overwrite the actual local volume.
            if (isNew) return this.originalHandler({...action, volume: nativeMax});
            return;
        }
        if (Object.prototype.hasOwnProperty.call(this.settings[userId] ?? {}, context)) {
            delete this.settings[userId][context];
            if (!Object.keys(this.settings[userId]).length) delete this.settings[userId];
            this.api.Data.save("volumeOverrides", this.settings);
        }
        return this.originalHandler(action);
    }
    dispatchSavedVolumes() {
        if (!this.isPatched) return;
        for (const [userId, contexts] of Object.entries(this.settings)) {
            for (const [context, volume] of Object.entries(contexts ?? {})) {
                if (Number.isFinite(volume)) this.dispatcher.dispatch({type: VOLUME, userId, context, volume});
            }
        }
    }
    patchMenu(tree) {
        if (!this.running || !tree?.props) return;
        try {
            const ids = [];
            const visit = (node, depth = 0) => {
                if (depth > 30 || node == null) return node;
                if (Array.isArray(node)) return node.map(child => visit(child, depth + 1));
                if (!BdApi.React.isValidElement(node)) return node;
                const props = node.props ?? {}, next = {};
                if (typeof props.id === "string" && /volume/i.test(props.id)) {
                    ids.push(props.id);
                    for (const key of ["render", "control"]) {
                        if (typeof props[key] !== "function") continue;
                        const original = props[key], plugin = this;
                        next[key] = function (...args) {
                            return plugin.extendRenderedControl(Reflect.apply(original, this, args));
                        };
                    }
                }
                if (props.children != null) next.children = visit(props.children, depth + 1);
                return Object.keys(next).length ? BdApi.React.cloneElement(node, next) : node;
            };
            // ContextMenu.patch ignores callback return values. Mutate the tree
            // provided by BetterDiscord, cloning the nested React elements.
            tree.props.children = visit(tree.props.children);
            this.diagnostics.menusSeen++;
            this.diagnostics.lastMenu = tree.props.navId ?? "unknown";
            this.diagnostics.volumeItemIds = ids;
            this.record("menu-opened");
        }
        catch (error) { this.record("menu-error", error); }
    }
    extendRenderedControl(node, depth = 0) {
        const React = BdApi.React;
        if (depth > 25 || node == null) return node;
        if (Array.isArray(node)) return node.map(child => this.extendRenderedControl(child, depth + 1));
        if (!React.isValidElement(node) || node.type === this.EnhancedSlider) return node;
        const props = node.props ?? {};
        const maxKey = Number.isFinite(props.maxValue) ? "maxValue" : Number.isFinite(props.max) ? "max" : null;
        const callbackKey = typeof props.onValueChange === "function" ? "onValueChange" : typeof props.onChange === "function" ? "onChange" : null;
        if (maxKey && callbackKey && props[maxKey] >= 100) {
            this.diagnostics.slidersFound++;
            this.record("slider-connected");
            return React.createElement(this.EnhancedSlider, {original: node, maxKey, callbackKey});
        }
        if (props.children != null) return React.cloneElement(node, {children: this.extendRenderedControl(props.children, depth + 1)});
        return node;
    }
    makeSliderComponent() {
        const plugin = this, React = BdApi.React;
        return function VoxDialSlider({original, maxKey, callbackKey}) {
            const maximum = plugin.maxVolumePercent;
            const raw = original.props.value ?? original.props.initialValue ?? original.props.currentVolume ?? 100;
            const initial = Number.isFinite(raw) ? raw : 100;
            const [percent, setPercent] = React.useState(initial);
            const current = React.useRef(initial), rootRef = React.useRef(null), applyRef = React.useRef(null);
            const apply = (value, originalArgs) => {
                const next = Math.max(0, Math.min(maximum, Math.round(Number(value))));
                if (!Number.isFinite(next)) return;
                current.current = next;
                setPercent(next);
                if (originalArgs) original.props[callbackKey](...originalArgs);
                else if (original.type === "input" && callbackKey === "onChange") original.props.onChange({target: {value: String(next)}});
                else original.props[callbackKey](next);
            };
            applyRef.current = apply;
            React.useEffect(() => {
                const root = rootRef.current;
                if (!root) return;
                const wheel = event => {
                    if (!event.deltaY) return;
                    event.preventDefault();
                    event.stopPropagation();
                    applyRef.current(current.current + (event.deltaY < 0 ? 1 : -1) * (event.shiftKey ? 25 : 5));
                };
                root.addEventListener("wheel", wheel, {passive: false});
                return () => root.removeEventListener("wheel", wheel);
            }, []);
            const sliderProps = {[maxKey]: maximum, [callbackKey]: (...args) => {
                const value = original.type === "input" ? args[0]?.target?.value : args[0];
                apply(value, args);
            }};
            for (const key of ["initialValue", "value", "currentVolume"]) if (key in original.props) sliderProps[key] = percent;
            const button = (text, value, reset = false) => React.createElement("button", {
                key: text, type: "button", onClick: () => apply(reset ? 100 : current.current + value),
                style: {border: 0, borderRadius: 4, padding: "4px 7px", cursor: "pointer", color: "var(--text-normal)", background: "var(--background-modifier-selected)"}
            }, text);
            return React.createElement("div", {
                ref: rootRef, "data-voxdial": VERSION,
                onClick: event => event.stopPropagation(), onMouseDown: event => event.stopPropagation(),
                style: {display: "flex", flexDirection: "column", gap: 8, padding: "4px 0", minWidth: 190}
            },
                React.createElement("div", {style: {display: "flex", justifyContent: "space-between", fontSize: 12}},
                    React.createElement("span", null, "VoxDial"),
                    React.createElement("span", null, Math.round(percent) + "% / " + maximum + "%")),
                React.cloneElement(original, sliderProps),
                React.createElement("input", {
                    type: "number", min: 0, max: maximum, step: 1, value: Math.round(percent),
                    "aria-label": "VoxDial: porcentaje de volumen",
                    onChange: event => { if (event.target.value !== "") apply(event.target.value); },
                    style: {boxSizing: "border-box", width: "100%", padding: "5px 8px", borderRadius: 4, border: "1px solid var(--input-border-default)", color: "var(--text-normal)", background: "var(--input-background)"}
                }),
                React.createElement("div", {style: {display: "flex", flexWrap: "wrap", gap: 4}},
                    button("−50", -50), button("−10", -10), button("+10", 10), button("+50", 50), button("100%", 0, true)));
        };
    }
    record(stage, error) {
        Object.assign(this.diagnostics, {stage, audioSync: this.isPatched, dispatcher: !!this.dispatcher,
            conversion: !!this.audioConvert, mediaStore: !!this.mediaStore, mediaActions: !!this.mediaActions, maximum: this.maxVolumePercent});
        if (error) {
            this.diagnostics.lastError = String(error?.stack ?? error);
            this.api.Logger.error(stage, error);
        }
        this.api.Data.save("diagnostics", {...this.diagnostics});
        for (const element of this.statusElements) element.textContent = this.statusText();
    }
    statusText() {
        return "VoxDial " + VERSION + " · Menús: " + (this.diagnostics.menusSeen ?? 0) +
            " · Controles conectados: " + (this.diagnostics.slidersFound ?? 0) + " · Audio: " +
            (this.isPatched ? "conectado" : "esperando módulos") +
            (this.diagnostics.lastError ? " · Error: " + this.diagnostics.lastError.split("\n")[0] : "");
    }
    limitMaximum(value) {
        return Math.max(200, Math.min(10000, Number.isFinite(Number(value)) ? Math.round(Number(value)) : 1000));
    }
    getSettingsPanel() {
        const root = document.createElement("div");
        root.style.cssText = "padding:16px;display:flex;flex-direction:column;gap:12px";
        const text = document.createElement("p");
        text.textContent = "VoxDial amplía el control de volumen del menú contextual de usuarios y transmisiones. Rueda: ±5%; Mayús + rueda: ±25%.";
        const label = document.createElement("label");
        label.textContent = "Máximo de volumen (%) ";
        const input = document.createElement("input");
        Object.assign(input, {type: "number", min: "200", max: "10000", step: "50", value: String(this.maxVolumePercent)});
        input.style.cssText = "padding:6px;color:var(--text-normal);background:var(--input-background);border:1px solid var(--input-border-default);border-radius:4px;width:110px";
        input.addEventListener("change", () => {
            this.maxVolumePercent = this.limitMaximum(input.value);
            input.value = String(this.maxVolumePercent);
            this.api.Data.save("maxVolumePercent", this.maxVolumePercent);
            this.record("maximum-changed");
        });
        label.append(input);
        const note = document.createElement("small");
        note.textContent = "Cierra y vuelve a abrir el menú de volumen después de cambiar el máximo.";
        const status = document.createElement("p");
        status.textContent = this.statusText();
        this.statusElements.add(status);
        root.append(text, label, note, status);
        return root;
    }
};
