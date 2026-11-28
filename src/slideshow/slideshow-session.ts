import {
	cloneMindMapSlideshowBaseline,
	cloneMindMapSlideshowPlan,
	cloneMindMapSlideshowState,
	createInactiveMindMapSlideshowState,
	getMindMapSlideshowCurrentStep,
	isMindMapSlideshowActive,
	isMindMapSlideshowSourceCurrent,
	reduceMindMapSlideshowState,
	type MindMapSlideshowBaseline,
	type MindMapSlideshowExitResult,
	type MindMapSlideshowPlan,
	type MindMapSlideshowSourceInput,
	type MindMapSlideshowState,
	type MindMapSlideshowStaleReason,
} from "./slideshow";

/**
 * Per-tab, framework-free playback session.
 *
 * The class is intentionally small: host adapters own rendering and source
 * reads, while this object owns only a cursor, stale guards, and the baseline
 * needed to restore the tab after exit.
 */
export class MindMapSlideshowSession {
	private state: MindMapSlideshowState = createInactiveMindMapSlideshowState();

	public getState(): MindMapSlideshowState {
		return cloneMindMapSlideshowState(this.state);
	}

	public getCurrentStep() {
		const step = getMindMapSlideshowCurrentStep(this.state);
		return step === null
			? null
			: { ...step, breadcrumbNodeIds: [...step.breadcrumbNodeIds] };
	}

	public isActive(): boolean {
		return isMindMapSlideshowActive(this.state);
	}

	public start(
		plan: MindMapSlideshowPlan,
		baseline: MindMapSlideshowBaseline,
		initialStepIndex?: number,
	): MindMapSlideshowState {
		this.state = reduceMindMapSlideshowState(this.state, {
			type: "start",
			plan,
			baseline,
			initialStepIndex,
		});
		return this.getState();
	}

	/** Enter the preparation state before a host performs async fit/layout work. */
	public prepare(
		plan: MindMapSlideshowPlan,
		baseline: MindMapSlideshowBaseline,
		initialStepIndex?: number,
	): MindMapSlideshowState {
		this.state = reduceMindMapSlideshowState(this.state, {
			type: "prepare",
			plan,
			baseline,
			initialStepIndex,
		});
		return this.getState();
	}

	/** Complete preparation and begin playback at the first step. */
	public play(): MindMapSlideshowState {
		if (this.state.status === "preparing") {
			this.state = {
				...cloneMindMapSlideshowState(this.state),
				status: "playing",
			};
		}
		return this.getState();
	}

	public next(source?: MindMapSlideshowSourceInput): MindMapSlideshowState {
		if (!this.ensureCurrentSource(source)) {
			return this.getState();
		}
		this.state = reduceMindMapSlideshowState(this.state, { type: "next" });
		return this.getState();
	}

	public previous(source?: MindMapSlideshowSourceInput): MindMapSlideshowState {
		if (!this.ensureCurrentSource(source)) {
			return this.getState();
		}
		this.state = reduceMindMapSlideshowState(this.state, {
			type: "previous",
		});
		return this.getState();
	}

	public first(source?: MindMapSlideshowSourceInput): MindMapSlideshowState {
		if (!this.ensureCurrentSource(source)) {
			return this.getState();
		}
		this.state = reduceMindMapSlideshowState(this.state, { type: "first" });
		return this.getState();
	}

	public last(source?: MindMapSlideshowSourceInput): MindMapSlideshowState {
		if (!this.ensureCurrentSource(source)) {
			return this.getState();
		}
		this.state = reduceMindMapSlideshowState(this.state, { type: "last" });
		return this.getState();
	}

	public goTo(
		index: number,
		source?: MindMapSlideshowSourceInput,
	): MindMapSlideshowState {
		if (!this.ensureCurrentSource(source)) {
			return this.getState();
		}
		this.state = reduceMindMapSlideshowState(this.state, {
			type: "go-to",
			index,
		});
		return this.getState();
	}

	public pause(source?: MindMapSlideshowSourceInput): MindMapSlideshowState {
		if (!this.ensureCurrentSource(source)) {
			return this.getState();
		}
		this.state = reduceMindMapSlideshowState(this.state, { type: "pause" });
		return this.getState();
	}

	public resume(source?: MindMapSlideshowSourceInput): MindMapSlideshowState {
		if (!this.ensureCurrentSource(source)) {
			return this.getState();
		}
		this.state = reduceMindMapSlideshowState(this.state, { type: "resume" });
		return this.getState();
	}

	/** Mark the current route stale after a host source event. */
	public markSourceStale(
		reason: MindMapSlideshowStaleReason = "source-revision-changed",
	): MindMapSlideshowState {
		this.state = reduceMindMapSlideshowState(this.state, {
			type: "mark-stale",
			reason,
		});
		return this.getState();
	}

	/**
	 * Exit playback and return the captured baseline for the host to restore.
	 * Calling exit while inactive is harmless and returns a null baseline.
	 */
	public exit(): MindMapSlideshowExitResult {
		const previousState = this.getState();
		const baseline =
			this.state.baseline === null
				? null
				: cloneMindMapSlideshowBaseline(this.state.baseline);
		this.state = reduceMindMapSlideshowState(this.state, { type: "exit" });
		return { baseline, previousState };
	}

	/** Clear a stale/finished session without exposing its old route. */
	public reset(): void {
		this.state = createInactiveMindMapSlideshowState();
	}

	private ensureCurrentSource(source: MindMapSlideshowSourceInput | undefined): boolean {
		if (!isMindMapSlideshowActive(this.state) || source === undefined) {
			return true;
		}
		const plan = this.state.plan;
		if (plan === null || isMindMapSlideshowSourceCurrent(plan, source)) {
			return true;
		}
		const reason: MindMapSlideshowStaleReason =
			("path" in source ? source.path : source.sourcePath) !== plan.path
				? "source-path-changed"
				: "source-revision-changed";
		this.state = reduceMindMapSlideshowState(this.state, {
			type: "mark-stale",
			reason,
		});
		return false;
	}
}

/**
 * Clone a route before handing it to a tab. Useful when a host keeps a shared
 * route cache while every tab still needs independent cursor state.
 */
export function cloneSlideshowPlanForTab(
	plan: MindMapSlideshowPlan,
): MindMapSlideshowPlan {
	return cloneMindMapSlideshowPlan(plan);
}
