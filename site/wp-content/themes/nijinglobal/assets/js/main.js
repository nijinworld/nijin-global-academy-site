/* Global Academy Theme - main.js
   モバイルメニュー、スクロールアニメーション、UX補助 */
(function () {
	'use strict';

	document.addEventListener('DOMContentLoaded', function () {
		initMobileMenu();
		initScrollReveal();
		initBackToTop();
		initHeaderShadowOnScroll();
		initSmoothAnchors();
	});

	function initMobileMenu() {
		var toggle = document.querySelector('.menu-toggle');
		var nav    = document.querySelector('.primary-nav');
		if (!toggle || !nav) return;

		toggle.addEventListener('click', function () {
			var expanded = toggle.getAttribute('aria-expanded') === 'true';
			toggle.setAttribute('aria-expanded', String(!expanded));
			nav.classList.toggle('is-open', !expanded);
			document.body.classList.toggle('menu-open', !expanded);
		});

		nav.querySelectorAll('a').forEach(function (link) {
			link.addEventListener('click', function () {
				if (nav.classList.contains('is-open')) {
					nav.classList.remove('is-open');
					toggle.setAttribute('aria-expanded', 'false');
					document.body.classList.remove('menu-open');
				}
			});
		});
	}

	function initScrollReveal() {
		if (!('IntersectionObserver' in window)) {
			document.querySelectorAll('.section__header,.feature-card,.concern-card,.course-card,.teacher-card,.plan-card,.voice-card,.day__step').forEach(function (el) {
				el.classList.add('is-visible');
			});
			return;
		}

		var io = new IntersectionObserver(function (entries) {
			entries.forEach(function (entry) {
				if (entry.isIntersecting) {
					entry.target.classList.add('is-visible');
					io.unobserve(entry.target);
				}
			});
		}, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

		document.querySelectorAll('.section__header,.feature-card,.concern-card,.course-card,.teacher-card,.plan-card,.voice-card,.day__step').forEach(function (el) {
			io.observe(el);
		});
	}

	function initBackToTop() {
		var link = document.querySelector('.back-to-top');
		if (!link) return;
		link.addEventListener('click', function (e) {
			e.preventDefault();
			window.scrollTo({ top: 0, behavior: 'smooth' });
		});
	}

	function initHeaderShadowOnScroll() {
		var header = document.querySelector('.site-header');
		if (!header) return;
		var lastY = 0;
		var onScroll = function () {
			var y = window.scrollY || window.pageYOffset;
			if (y > 12) {
				header.classList.add('is-scrolled');
			} else {
				header.classList.remove('is-scrolled');
			}
			lastY = y;
		};
		window.addEventListener('scroll', onScroll, { passive: true });
		onScroll();
	}

	function initSmoothAnchors() {
		document.querySelectorAll('a[href^="#"]').forEach(function (link) {
			var href = link.getAttribute('href');
			if (!href || href === '#' || href === '#top') return;
			link.addEventListener('click', function (e) {
				var target = document.querySelector(href);
				if (!target) return;
				e.preventDefault();
				var offset = (document.querySelector('.site-header') || {}).offsetHeight || 0;
				var rect   = target.getBoundingClientRect();
				var top    = rect.top + window.scrollY - offset - 8;
				window.scrollTo({ top: top, behavior: 'smooth' });
			});
		});
	}
})();
