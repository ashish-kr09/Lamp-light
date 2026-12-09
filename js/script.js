(() => {
	const body = document.body;
	const pullCord = document.getElementById("pullCord");
	const pullHint = document.getElementById("pullHint");
	const modeButtons = document.querySelectorAll(".mode-dot");

	let isOn = body.classList.contains("lamp-on");
	let isDragging = false;
	let hasTriggeredInDrag = false;
	let dragMoved = false;
	let startY = 0;
	let audioCtx = null;

	const PULL_THRESHOLD = 22;
	const MAX_PULL = 42;

	/**
	 * Synthesize a subtle mechanical pull-chain switch click via Web Audio API.
	 */
	function playSwitchClick(turningOn) {
		try {
			const AudioContextClass = window.AudioContext || window.webkitAudioContext;
			if (!AudioContextClass) return;

			if (!audioCtx) {
				audioCtx = new AudioContextClass();
			}
			if (audioCtx.state === "suspended") {
				audioCtx.resume();
			}

			const now = audioCtx.currentTime;
			const osc = audioCtx.createOscillator();
			const gain = audioCtx.createGain();

			osc.type = "triangle";
			osc.frequency.setValueAtTime(turningOn ? 620 : 440, now);
			osc.frequency.exponentialRampToValueAtTime(turningOn ? 180 : 120, now + 0.045);

			gain.gain.setValueAtTime(0.08, now);
			gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

			osc.connect(gain);
			gain.connect(audioCtx.destination);

			osc.start(now);
			osc.stop(now + 0.055);
		} catch {
			// Ignore audio errors if blocked by browser autoplay policy
		}
	}

	/**
	 * Toggle lamp power state and update ARIA attributes.
	 */
	function toggleLamp(forceState) {
		isOn = typeof forceState === "boolean" ? forceState : !isOn;
		body.classList.toggle("lamp-on", isOn);
		pullCord.setAttribute("aria-checked", String(isOn));
		pullHint?.classList.add("is-hidden");
		playSwitchClick(isOn);
	}

	/**
	 * Animate a crisp pull-and-release stroke when clicked/tapped or activated via keyboard.
	 */
	function triggerClickPull() {
		pullCord.classList.remove("is-springing");
		body.style.setProperty("--pull-offset", "24px");

		requestAnimationFrame(() => {
			toggleLamp();
			setTimeout(() => {
				pullCord.classList.add("is-springing");
				body.style.setProperty("--pull-offset", "0px");
			}, 95);
		});
	}

	/* Pointer Drag & Pull Physics */
	pullCord.addEventListener("pointerdown", (event) => {
		if (event.button !== 0 && event.pointerType === "mouse") return;
		isDragging = true;
		hasTriggeredInDrag = false;
		dragMoved = false;
		startY = event.clientY;

		pullCord.classList.remove("is-springing");
		pullCord.classList.add("is-dragging");
		pullCord.setPointerCapture(event.pointerId);
	});

	pullCord.addEventListener("pointermove", (event) => {
		if (!isDragging) return;

		const rawDelta = Math.max(0, event.clientY - startY);
		if (rawDelta > 4) {
			dragMoved = true;
		}

		// Apply soft resistance as the cord nears MAX_PULL
		const dampedPull = MAX_PULL * (1 - Math.exp(-rawDelta / 34));
		body.style.setProperty("--pull-offset", `${dampedPull.toFixed(1)}px`);

		if (dampedPull >= PULL_THRESHOLD && !hasTriggeredInDrag) {
			hasTriggeredInDrag = true;
			toggleLamp();
		}
	});

	function endDrag(event) {
		if (!isDragging) return;
		isDragging = false;
		pullCord.classList.remove("is-dragging");

		if (pullCord.hasPointerCapture(event.pointerId)) {
			pullCord.releasePointerCapture(event.pointerId);
		}

		if (!dragMoved && !hasTriggeredInDrag) {
			triggerClickPull();
			return;
		}

		pullCord.classList.add("is-springing");
		body.style.setProperty("--pull-offset", "0px");
	}

	pullCord.addEventListener("pointerup", endDrag);
	pullCord.addEventListener("pointercancel", endDrag);

	/* Keyboard accessibility (Space / Enter) */
	pullCord.addEventListener("keydown", (event) => {
		if (event.key === " " || event.key === "Enter") {
			event.preventDefault();
			triggerClickPull();
		}
	});

	/* Light Mode Selector */
	modeButtons.forEach((button) => {
		button.addEventListener("click", () => {
			const mode = button.dataset.setMode;
			if (!mode) return;

			body.dataset.mode = mode;
			modeButtons.forEach((btn) => btn.classList.toggle("is-active", btn === button));

			if (!isOn) {
				toggleLamp(true);
			} else {
				playSwitchClick(true);
			}
		});
	});
})();
