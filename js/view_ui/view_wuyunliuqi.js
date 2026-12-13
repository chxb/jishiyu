/*
    Copyright (C) 2026 xianbo.chen@gmail.com
    Licensed under AGPL-3.0
*/

(function () {

    var wylqData = null;
    var boundaryMode = "dahan";
    var currentTab = "fenxi";
    var lastRecord = null;

    // 大寒起算：初运/初气从 210°（左下）顺时针，使三气中心在正上、终气中心在正下
    var DISC_START = 210;
    var CUR_BLUE = "#3A78D0";
    var RING_STROKE = "#ffffff";
    var NAME_RING_FILL = "#FAF6EE";

    // 明度相近、饱和适中的五行色，黑字可读；君火偏浅、相火偏深以作区分
    var WX_FILL = {
        木: "#5CC08F",
        火: "#EF6B5E",
        土: "#DDA15E",
        金: "#F4CF4E",
        水: "#5A9EE6"
    };
    var WX_FILL_JUN = "#F59A8C";
    var WX_FILL_XIANG = "#E04B3E";
    var WX_INK = {
        木: "#066B4A",
        火: "#9B1C18",
        土: "#6B3A08",
        金: "#8A5A00",
        水: "#0A4A9E"
    };

    function polar(cx, cy, r, deg) {
        var rad = (deg - 90) * Math.PI / 180;
        return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
    }

    function arcPath(cx, cy, r0, r1, a0, a1) {
        var large = (a1 - a0) > 180 ? 1 : 0;
        var p0 = polar(cx, cy, r1, a0);
        var p1 = polar(cx, cy, r1, a1);
        var p2 = polar(cx, cy, r0, a1);
        var p3 = polar(cx, cy, r0, a0);
        return [
            "M", p0.x, p0.y,
            "A", r1, r1, 0, large, 1, p1.x, p1.y,
            "L", p2.x, p2.y,
            "A", r0, r0, 0, large, 0, p3.x, p3.y,
            "Z"
        ].join(" ");
    }

    function midAngle(a0, a1) {
        return (a0 + a1) / 2;
    }

    /** 步段起止角：按大寒年圈真实时刻，不再等分 */
    function stepAngles(step) {
        var t0 = step.tStart != null ? step.tStart : 0;
        var t1 = step.tEnd != null ? step.tEnd : t0;
        if (t1 <= t0) t1 = t0 + 0.001;
        return {
            a0: DISC_START + t0 * 360,
            a1: DISC_START + t1 * 360
        };
    }

    function esc(s) {
        return String(s == null ? "" : s)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function wxFill(wuxing, qiName) {
        if (qiName === "少阴君火") return WX_FILL_JUN;
        if (qiName === "少阳相火") return WX_FILL_XIANG;
        return WX_FILL[wuxing] || "#e8e8e8";
    }

    function formatDay(month, day) {
        return month + "/" + day;
    }

    function stepDayLabel(step) {
        if (step.startMonth != null && step.startDay != null) {
            return formatDay(step.startMonth, step.startDay);
        }
        if (!step.startText) return "";
        var p = step.startText.split("-");
        return formatDay(parseInt(p[1], 10), parseInt(p[2], 10));
    }

    /** 排盘时刻在大寒年圈上的角度（DISC_START 起顺时针） */
    function paipanAngle(data) {
        var startMs = Date.parse((data.daHanStart || "").replace(/-/g, "/"));
        var endMs = Date.parse((data.daHanEnd || "").replace(/-/g, "/"));
        var now = data.datetime instanceof Date ? data.datetime : new Date(data.datetime);
        var nowMs = now.getTime();
        if (!isFinite(startMs) || !isFinite(endMs) || endMs <= startMs) {
            return DISC_START;
        }
        var t = (nowMs - startMs) / (endMs - startMs);
        if (t < 0) t = 0;
        if (t > 1) t = 1;
        return DISC_START + t * 360;
    }

    function svgRoot(size, inner) {
        var pad = 32;
        return '<svg class="wylq-svg" viewBox="' + (-pad) + " " + (-pad) + " "
            + (size + pad * 2) + " " + (size + pad * 2)
            + '" xmlns="http://www.w3.org/2000/svg">' + inner + "</svg>";
    }

    /** 外圈二十四节气：贴外环刻度 + 名称/日期 */
    function appendJieQiLabels(parts, cx, cy, rOuter, data) {
        var marks = data.jieQiMarks || [];
        var tickIn = 2;
        var tickOut = 7;
        var labelR = rOuter + tickOut + 11;
        for (var i = 0; i < marks.length; i++) {
            var m = marks[i];
            var deg = DISC_START + m.t * 360;
            var p0 = polar(cx, cy, rOuter - tickIn, deg);
            var p1 = polar(cx, cy, rOuter + tickOut, deg);
            parts.push(
                '<line class="wylq-jieqi-tick" x1="' + p0.x.toFixed(2) + '" y1="' + p0.y.toFixed(2)
                + '" x2="' + p1.x.toFixed(2) + '" y2="' + p1.y.toFixed(2)
                + '" stroke="#5a4e42" stroke-width="1.2" stroke-linecap="round"></line>'
            );
            parts.push(fanLabel(cx, cy, labelR, deg, m.name, formatDay(m.month, m.day), 9));
        }
    }

    function normDeg(deg) {
        var d = deg % 360;
        if (d < 0) d += 360;
        return d;
    }

    /**
     * 扇形标注：整块按扇区中线旋转。
     * 上半圈字顶朝外；下半圈翻转 180°，字顶向上便于阅读。
     * 两行：名称 / 角色；单行用于步名/日期。
     */
    function fanLabel(cx, cy, r, deg, line1, line2, fontSize) {
        if (!line1) return "";
        var p = polar(cx, cy, r, deg);
        var fs = fontSize || 13;
        var ang = normDeg(deg);
        var flip = ang > 90 && ang < 270;
        var rot = flip ? deg + 180 : deg;
        var top = flip && line2 ? line2 : line1;
        var bot = flip && line2 ? line1 : line2;
        var html = '<g class="wylq-fan-g" transform="translate('
            + p.x.toFixed(2) + " " + p.y.toFixed(2) + ") rotate(" + Number(rot).toFixed(2) + ')">';
        if (line2) {
            html += '<text class="wylq-fan" text-anchor="middle" dominant-baseline="middle" y="'
                + (-fs * 0.58).toFixed(2) + '" font-size="' + fs + '">' + esc(top) + "</text>";
            html += '<text class="wylq-fan wylq-fan-sub" text-anchor="middle" dominant-baseline="middle" y="'
                + (fs * 0.62).toFixed(2) + '" font-size="' + Math.max(8, fs - 1) + '">' + esc(bot) + "</text>";
        } else {
            html += '<text class="wylq-fan" text-anchor="middle" dominant-baseline="middle" font-size="'
                + fs + '">' + esc(line1) + "</text>";
        }
        return html + "</g>";
    }

    function currentDot(cx, cy, r, deg) {
        var p = polar(cx, cy, r, deg);
        return '<circle cx="' + p.x.toFixed(2) + '" cy="' + p.y.toFixed(2)
            + '" r="5" fill="' + CUR_BLUE + '" stroke="#fff" stroke-width="1.5"></circle>';
    }

    function centerHub(cx, cy, r, data) {
        var fill = wxFill(data.suiYun.wuxing);
        var ink = WX_INK[data.suiYun.wuxing] || "#222";
        var title = data.suiYun.title || (data.suiYun.wuxing + "运");
        return [
            '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + fill + '" stroke="' + RING_STROKE + '" stroke-width="1"></circle>',
            '<text class="wylq-center-title" x="' + cx + '" y="' + (cy - 7) + '" text-anchor="middle" dominant-baseline="middle" fill="' + ink + '">' + esc(title) + "</text>",
            '<text class="wylq-center-sub" x="' + cx + '" y="' + (cy + 10) + '" text-anchor="middle" dominant-baseline="middle">中运</text>'
        ].join("");
    }

    function renderMeta(data) {
        $("#wylq_date").text(data.date);
        var ganHtml = "<span class='" + wuxingStyle(tianganWuxing(data.yearGan)) + "'>" + data.yearGan + "</span>";
        var zhiHtml = "<span class='" + wuxingStyle(dizhiWuxing(data.yearZhi)) + "'>" + data.yearZhi + "</span>";
        $("#wylq_yeargz").html(ganHtml + zhiHtml + "年");
        $("#wylq_jieqi").text(data.jieqi);

        $("#wylq_boundary_label").text(data.boundaryLabel || "大寒");

        var sy = data.suiYun;
        var tags = (data.heHua || []).map(function (t) {
            return "<span class='wylq-tag' data-hehua='" + esc(t) + "'>" + esc(t) + "</span>";
        }).join("");
        $("#wylq_summary").html(
            "<span class='" + wuxingStyle(sy.wuxing) + "'>" + esc(sy.name) + "</span>"
            + "　司天<span class='" + wuxingStyle(data.siTian.wuxing) + "'>" + esc(data.siTian.short) + "</span>"
            + "　在泉<span class='" + wuxingStyle(data.zaiQuan.wuxing) + "'>" + esc(data.zaiQuan.short) + "</span>"
            + (tags ? "<div class='wylq-tags'>" + tags + "</div>" : "")
        );

        var yun = data.yunSteps[data.currentYunIndex];
        var qi = data.qiSteps[data.currentQiIndex];
        $("#wylq_current").html(
            "当前：" + esc(yun.name) + "（主" + esc(yun.zhu.title) + " / 客" + esc(yun.ke.title) + "）"
            + " · " + esc(qi.name)
            + "（主" + esc(qi.zhu.short) + " / 客" + esc(qi.ke.short) + "）"
            + "<br/>客主加临：" + esc(data.keZhuJiaLin.text)
        );
        $("#wylq_note").text(data.note || "运段按大寒划分");
        renderAnalysis(data);
    }

    function cellHtml(label, valueHtml, full) {
        return '<div class="wylq-cell' + (full ? " wylq-cell-full" : "") + '">'
            + '<div class="wylq-cell-label">' + esc(label) + "</div>"
            + '<div class="wylq-cell-value">' + valueHtml + "</div>"
            + "</div>";
    }

    function coloredWx(text, wuxing) {
        return "<span class='" + wuxingStyle(wuxing) + "'>" + esc(text) + "</span>";
    }

    function yunStepDisplay(stepPart) {
        var level = stepPart.tai ? "太过" : "不及";
        return stepPart.wuxing + "运" + level + "（" + stepPart.title + "）";
    }

    function renderAnalysis(data) {
        var yun = data.currentYun || data.yunSteps[data.currentYunIndex];
        var qi = data.currentQi || data.qiSteps[data.currentQiIndex];
        var jiaLin = data.keZhuJiaLin || {};
        var yearTitle = esc(data.yearGanZhi) + "年";
        if (data.lunarText) {
            var m = data.lunarText.match(/年(.+月.+?) /);
            if (m) yearTitle = esc(data.yearGanZhi) + "年" + esc(m[1]);
        }

        var yearCard = '<div class="wylq-card">'
            + '<div class="wylq-card-title">' + yearTitle + "</div>"
            + '<div class="wylq-grid">'
            + cellHtml("岁运", coloredWx(data.suiYun.display || data.suiYun.name, data.suiYun.wuxing))
            + cellHtml("司天", coloredWx(data.siTian.display || data.siTian.name, data.siTian.wuxing))
            + cellHtml("在泉", coloredWx(data.zaiQuan.display || data.zaiQuan.name, data.zaiQuan.wuxing))
            + cellHtml("交运日", esc(data.jiaoYunDay || "—"))
            + "</div></div>";

        var periodTitle = esc(yun.name) + "，" + esc(qi.name);
        var periodCard = '<div class="wylq-card">'
            + '<div class="wylq-card-title">' + periodTitle + "</div>"
            + '<div class="wylq-grid">'
            + cellHtml("主运", coloredWx(yunStepDisplay(yun.zhu), yun.zhu.wuxing))
            + cellHtml("客运", coloredWx(yunStepDisplay(yun.ke), yun.ke.wuxing))
            + cellHtml("主气", coloredWx(
                qi.zhu.name + "（" + (qi.zhu.yinyang || "") + "）", qi.zhu.wuxing))
            + cellHtml("客气", coloredWx(
                qi.ke.name + "（" + (qi.ke.yinyang || "") + "）", qi.ke.wuxing))
            + cellHtml("客主加临", esc(jiaLin.brief || jiaLin.text || "—"), true)
            + cellHtml("所在节气", esc(data.currentJieQi || "—"), true)
            + "</div></div>";

        var heHua = (data.heHua || []).map(function (t) {
            return "<span class='wylq-tag' data-hehua='" + esc(t) + "'>" + esc(t) + "</span>";
        }).join("");

        var yearLink = '<div class="wylq-year-link" id="wylq_year_analysis">全年运气分析</div>'
            + (heHua ? "<div class='wylq-tags' style='text-align:center;margin-bottom:8px;'>" + heHua + "</div>" : "");

        $("#wylq_analysis").html(yearCard + periodCard + yearLink);
        bindAnalysisClicks(data);
    }

    function bindAnalysisClicks(data) {
        $("#wylq_year_analysis").off("click").on("click", function () {
            layui.use(["wuyunliuqi_info"], function () {
                var info = layui.wuyunliuqi_info;
                var sy = info.getSuiYunInfo(data.suiYun.wuxing, data.suiYun.level);
                var st = info.getQiInfo(data.siTian.name);
                var zq = info.getQiInfo(data.zaiQuan.name);
                var tags = (data.heHua || []).length
                    ? data.heHua.map(function (t) { return t + "：" + info.getHeHuaInfo(t); }).join("<br/>")
                    : "本年无特殊合化标记";
                showTip("全年运气分析　" + data.yearGanZhi + "年", [
                    "<span style='color:var(--theme-color)'>岁运</span>：" + esc(data.suiYun.display)
                    + "<br/>气候：" + sy.climate + "<br/>发病倾向：" + sy.disease,
                    "<span style='color:var(--theme-color)'>司天</span>：" + esc(data.siTian.display)
                    + "<br/>" + st.climate + " " + st.disease,
                    "<span style='color:var(--theme-color)'>在泉</span>：" + esc(data.zaiQuan.display)
                    + "<br/>" + zq.climate + " " + zq.disease,
                    "<span style='color:var(--theme-color)'>合化</span><br/>" + tags
                ]);
            });
        });
        $("#wylq_analysis .wylq-tag").off("click").on("click", function () {
            var tag = $(this).attr("data-hehua");
            layui.use(["wuyunliuqi_info"], function () {
                var info = layui.wuyunliuqi_info;
                showTip(tag, [
                    "<span style='color:var(--theme-color)'>释义</span>：" + info.getHeHuaInfo(tag)
                ]);
            });
        });
    }

    function showMainPanel() {
        var isFenxi = currentTab === "fenxi";
        $("#wylq_analysis").toggle(isFenxi);
        $("#wuyunliuqi_pan").toggle(!isFenxi);
        $("#wylq_current").toggle(!isFenxi);
    }

    /**
     * 五运图（附图1）：外客运 → 中主运 → 内步名 → 心中运；大寒起顺时针五等分
     */
    function buildYunDisc(data, size) {
        var cx = size / 2, cy = size / 2;
        var rHub = size * 0.11;
        var rName0 = rHub, rName1 = size * 0.185;
        var rZhu0 = rName1, rZhu1 = size * 0.30;
        var rKe0 = rZhu1, rKe1 = size * 0.42;
        var n = 5;
        var parts = [];

        for (var i = 0; i < n; i++) {
            var step = data.yunSteps[i];
            var ang = stepAngles(step);
            var a0 = ang.a0, a1 = ang.a1;
            var mid = midAngle(a0, a1);

            // 主客环各按本环五行上色（与常见五运盘一致）
            parts.push(
                '<path class="wylq-sector" data-kind="yun" data-index="' + i + '" d="'
                + arcPath(cx, cy, rKe0, rKe1, a0, a1) + '" fill="' + wxFill(step.ke.wuxing)
                + '" stroke="' + RING_STROKE + '" stroke-width="1.5"></path>'
            );
            parts.push(
                '<path class="wylq-sector" data-kind="yun" data-index="' + i + '" d="'
                + arcPath(cx, cy, rZhu0, rZhu1, a0, a1) + '" fill="' + wxFill(step.zhu.wuxing)
                + '" stroke="' + RING_STROKE + '" stroke-width="1.5"></path>'
            );
            parts.push(
                '<path class="wylq-sector" data-kind="yun" data-index="' + i + '" d="'
                + arcPath(cx, cy, rName0, rName1, a0, a1) + '" fill="' + NAME_RING_FILL
                + '" stroke="' + RING_STROKE + '" stroke-width="1.5"></path>'
            );

            parts.push(fanLabel(cx, cy, (rKe0 + rKe1) / 2, mid, step.ke.title, "客运", 16));
            parts.push(fanLabel(cx, cy, (rZhu0 + rZhu1) / 2, mid, step.zhu.title, "主运", 16));
            parts.push(fanLabel(cx, cy, (rName0 + rName1) / 2, mid, step.name, null, 16));
        }

        appendJieQiLabels(parts, cx, cy, rKe1, data);
        parts.push(centerHub(cx, cy, rHub - 1, data));
        parts.push(currentDot(cx, cy, rKe1, paipanAngle(data)));
        return svgRoot(size, parts.join(""));
    }

    /**
     * 六气图（附图2）：外客气(司天/在泉) → 中主气 → 内步名 → 心中运
     */
    function buildQiDisc(data, size) {
        var cx = size / 2, cy = size / 2;
        var rHub = size * 0.11;
        var rName0 = rHub, rName1 = size * 0.185;
        var rZhu0 = rName1, rZhu1 = size * 0.30;
        var rKe0 = rZhu1, rKe1 = size * 0.42;
        var n = 6;
        var parts = [];

        for (var i = 0; i < n; i++) {
            var step = data.qiSteps[i];
            var ang = stepAngles(step);
            var a0 = ang.a0, a1 = ang.a1;
            var mid = midAngle(a0, a1);
            var keRole = step.isSiTian ? "司天" : (step.isZaiQuan ? "在泉" : "客气");

            parts.push(
                '<path class="wylq-sector" data-kind="qi" data-index="' + i + '" d="'
                + arcPath(cx, cy, rKe0, rKe1, a0, a1) + '" fill="' + wxFill(step.ke.wuxing, step.ke.name)
                + '" stroke="' + RING_STROKE + '" stroke-width="1.5"></path>'
            );
            parts.push(
                '<path class="wylq-sector" data-kind="qi" data-index="' + i + '" d="'
                + arcPath(cx, cy, rZhu0, rZhu1, a0, a1) + '" fill="' + wxFill(step.zhu.wuxing, step.zhu.name)
                + '" stroke="' + RING_STROKE + '" stroke-width="1.5"></path>'
            );
            parts.push(
                '<path class="wylq-sector" data-kind="qi" data-index="' + i + '" d="'
                + arcPath(cx, cy, rName0, rName1, a0, a1) + '" fill="' + NAME_RING_FILL
                + '" stroke="' + RING_STROKE + '" stroke-width="1.5"></path>'
            );

            parts.push(fanLabel(cx, cy, (rKe0 + rKe1) / 2, mid, step.ke.name, keRole, 14));
            parts.push(fanLabel(cx, cy, (rZhu0 + rZhu1) / 2, mid, step.zhu.name, "主气", 14));
            parts.push(fanLabel(cx, cy, (rName0 + rName1) / 2, mid, step.name, null, 15));
        }

        appendJieQiLabels(parts, cx, cy, rKe1, data);
        parts.push(centerHub(cx, cy, rHub - 1, data));
        parts.push(currentDot(cx, cy, rKe1, paipanAngle(data)));
        return svgRoot(size, parts.join(""));
    }

    /**
     * 运气总图（附图3）：外圈六气双环 + 内圈五运双环 + 心中运；五/六分界线错位
     */
    function buildZongDisc(data, size) {
        var cx = size / 2, cy = size / 2;
        var rHub = size * 0.09;
        var rYunZhu0 = rHub, rYunZhu1 = size * 0.165;
        var rYunKe0 = rYunZhu1, rYunKe1 = size * 0.24;
        var rQiZhu0 = rYunKe1, rQiZhu1 = size * 0.325;
        var rQiKe0 = rQiZhu1, rQiKe1 = size * 0.42;
        var parts = [];

        var nq = 6;
        for (var i = 0; i < nq; i++) {
            var qs = data.qiSteps[i];
            var qAng = stepAngles(qs);
            var a0 = qAng.a0, a1 = qAng.a1, mid = midAngle(a0, a1);
            // 与六气图一致：外客气、内主气（分界对准六气节气刻度）
            parts.push(
                '<path class="wylq-sector" data-kind="qi" data-index="' + i + '" d="'
                + arcPath(cx, cy, rQiKe0, rQiKe1, a0, a1) + '" fill="' + wxFill(qs.ke.wuxing, qs.ke.name)
                + '" stroke="' + RING_STROKE + '" stroke-width="1.5"></path>'
            );
            parts.push(
                '<path class="wylq-sector" data-kind="qi" data-index="' + i + '" d="'
                + arcPath(cx, cy, rQiZhu0, rQiZhu1, a0, a1) + '" fill="' + wxFill(qs.zhu.wuxing, qs.zhu.name)
                + '" stroke="' + RING_STROKE + '" stroke-width="1.5"></path>'
            );
            parts.push(fanLabel(cx, cy, (rQiKe0 + rQiKe1) / 2, mid, qs.ke.name, null, 13));
            parts.push(fanLabel(cx, cy, (rQiZhu0 + rQiZhu1) / 2, mid, qs.zhu.name, null, 13));
        }

        var ny = 5;
        for (var j = 0; j < ny; j++) {
            var ys = data.yunSteps[j];
            var yAng = stepAngles(ys);
            var b0 = yAng.a0, b1 = yAng.a1, midY = midAngle(b0, b1);
            // 与五运图一致：外客运、内主运（交运日，一般不在节气上）
            parts.push(
                '<path class="wylq-sector" data-kind="yun" data-index="' + j + '" d="'
                + arcPath(cx, cy, rYunKe0, rYunKe1, b0, b1) + '" fill="' + wxFill(ys.ke.wuxing)
                + '" stroke="' + RING_STROKE + '" stroke-width="1.5"></path>'
            );
            parts.push(
                '<path class="wylq-sector" data-kind="yun" data-index="' + j + '" d="'
                + arcPath(cx, cy, rYunZhu0, rYunZhu1, b0, b1) + '" fill="' + wxFill(ys.zhu.wuxing)
                + '" stroke="' + RING_STROKE + '" stroke-width="1.5"></path>'
            );
            parts.push(fanLabel(cx, cy, (rYunKe0 + rYunKe1) / 2, midY, ys.ke.title, null, 14));
            parts.push(fanLabel(cx, cy, (rYunZhu0 + rYunZhu1) / 2, midY, ys.zhu.title, null, 14));
        }

        appendJieQiLabels(parts, cx, cy, rQiKe1, data);
        parts.push(centerHub(cx, cy, rHub - 1, data));
        parts.push(currentDot(cx, cy, rQiKe1, paipanAngle(data)));
        return svgRoot(size, parts.join(""));
    }

    function renderDisc(data) {
        showMainPanel();
        if (currentTab === "fenxi") {
            renderAnalysis(data);
            return;
        }
        var size = 420;
        var html;
        if (currentTab === "yun") html = buildYunDisc(data, size);
        else if (currentTab === "qi") html = buildQiDisc(data, size);
        else html = buildZongDisc(data, size);
        $("#wuyunliuqi_pan").html(html);
        bindDiscClicks(data);
    }

    function showTip(title, lines) {
        layui.use(["wuyunliuqi_info"], function () {
            var info = layui.wuyunliuqi_info;
            var html = lines.join("<br/><br/>")
                + "<br/><br/><span style='color:#888;font-size:12px;'>" + info.disclaimer + "</span>";
            layer.open({
                type: 1,
                title: title,
                closeBtn: 1,
                shadeClose: true,
                anim: 2,
                area: ["var(--max-page-width)", "320px"],
                isOutAnim: false,
                offset: "b",
                skin: "popup-tip-box",
                shade: [0.01, "#000"],
                content: '<div class="popup-tip-content">' + html + "</div>"
            });
        });
    }

    function bindDiscClicks(data) {
        $("#wuyunliuqi_pan .wylq-sector").off("click").on("click", function () {
            var kind = $(this).attr("data-kind");
            var idx = parseInt($(this).attr("data-index"), 10);
            layui.use(["wuyunliuqi_info"], function () {
                var info = layui.wuyunliuqi_info;
                if (kind === "yun") {
                    var step = data.yunSteps[idx];
                    var zhuInfo = info.getSuiYunInfo(step.zhu.wuxing, step.zhu.tai ? "太过" : "不及");
                    showTip(step.name + "　主" + step.zhu.title + " / 客" + step.ke.title, [
                        "<span style='color:var(--theme-color)'>时段</span>：" + step.startText + " ~ " + step.endText,
                        "<span style='color:var(--theme-color)'>气候</span>：" + zhuInfo.climate,
                        "<span style='color:var(--theme-color)'>发病倾向</span>：" + zhuInfo.disease
                    ]);
                } else {
                    var qi = data.qiSteps[idx];
                    var qiInfo = info.getQiInfo(qi.zhu.name);
                    var keInfo = info.getQiInfo(qi.ke.name);
                    showTip(qi.name + "　主" + qi.zhu.short + " / 客" + qi.ke.short, [
                        "<span style='color:var(--theme-color)'>节气</span>：" + qi.jieQiRange + "（" + qi.startText + " ~ " + qi.endText + "）",
                        "<span style='color:var(--theme-color)'>主气</span>：" + qiInfo.climate + " " + qiInfo.disease,
                        "<span style='color:var(--theme-color)'>客气</span>：" + keInfo.climate + " " + keInfo.disease
                    ]);
                }
            });
        });

        $("#wylq_summary .wylq-tag").off("click").on("click", function () {
            var tag = $(this).attr("data-hehua");
            layui.use(["wuyunliuqi_info"], function () {
                var info = layui.wuyunliuqi_info;
                showTip(tag, [
                    "<span style='color:var(--theme-color)'>释义</span>：" + info.getHeHuaInfo(tag)
                ]);
            });
        });
    }

    function showWylq(data) {
        wylqData = data;
        renderMeta(data);
        renderDisc(data);
    }

    function runPaipan(datetime, mode) {
        layui.use(["wuyunliuqi"], function () {
            var aDate = datetime instanceof Date ? datetime : new Date(datetime);
            boundaryMode = mode === "lichun" ? "lichun" : "dahan";
            var data = layui.wuyunliuqi.paipan(
                aDate.getFullYear(), aDate.getMonth() + 1, aDate.getDate(),
                aDate.getHours(), aDate.getMinutes(), aDate.getSeconds() || 0,
                boundaryMode
            );
            showWylq(data);
            layui.viewmgr.showView("view_wuyunliuqi");
        });
    }

    function bindChrome() {
        $("#wylq_tabs .wylq-tab").off("click").on("click", function () {
            currentTab = $(this).attr("data-tab");
            $("#wylq_tabs .wylq-tab").removeClass("active");
            $(this).addClass("active");
            if (wylqData) renderDisc(wylqData);
        });
    }

    function resetToFenxiTab() {
        currentTab = "fenxi";
        $("#wylq_tabs .wylq-tab").removeClass("active");
        $("#wylq_tabs .wylq-tab[data-tab='fenxi']").addClass("active");
    }

    function doWuyunliuqi() {
        layui.use(["wuyunliuqi"], function () {
            var layerIdx = layer.open({
                type: 1,
                title: "五运六气排盘",
                closeBtn: 1,
                shadeClose: true,
                anim: 2,
                area: ["var(--max-page-width)", "360px"],
                isOutAnim: false,
                offset: "b",
                skin: "popup-yinpan-box",
                shade: [0.01, "#000"],
                zIndex: 980,
                content: `
                <div class="popup-yinpan-content">
                    <div>
                        <div style="margin-top:5px;margin-bottom: 15px;text-align: left;">
                            排盘时间：<span id="popup-wylq-currenttime" style="color: var(--theme-color);line-height: 1.3; border: 1px solid lightgray;padding: 3px;padding-right:20px;border-radius: 2px;"></span>
                            <span style="font-size: 10px;margin-left: -18px;pointer-events: none;">▼</span>
                            <span id="popup-wylq-curtimebtn" class="app-cur-time-btn"></span>
                        </div>
                        <div style="margin-top:5px;margin-bottom: 15px;text-align: left;">
                            交运：
                            <div class="wylq-seg" id="popup-wylq-boundary" style="margin-left:6px;">
                                <span data-mode="dahan" class="wylq-seg-item active">大寒</span>
                                <span data-mode="lichun" class="wylq-seg-item">立春</span>
                            </div>
                            <div style="margin-top:8px;color:#888;font-size:12px;">运步按大寒划分；立春仅对照干支年</div>
                        </div>
                    </div>
                    <div>
                        <button id="wylq_btn" class="app-paipan-button">开始排盘</button>
                    </div>
                </div>
                `
            });

            var popupMode = "dahan";
            var currentDate = layui.util.toDateString(new Date(), "yyyy-MM-dd HH:mm");
            $("#popup-wylq-currenttime").text(currentDate);
            new RolldateFull({
                el: "#popup-wylq-currenttime",
                value: currentDate,
                dateType: 1,
                format: "YYYY-MM-DD hh:mm",
                beginYear: 1800,
                endYear: 2199,
                zhaowanzhishi: false,
                showValue: function () {
                    return { dateValue: currentDate, wanzhishi: false };
                },
                confirm: function (date) {
                    $("#popup-wylq-currenttime").text(layui.util.toDateString(date, "yyyy-MM-dd HH:mm"));
                }
            });

            $("#popup-wylq-curtimebtn").off("click").on("click", function () {
                $("#popup-wylq-currenttime").text(layui.util.toDateString(new Date(), "yyyy-MM-dd HH:mm"));
            });

            $("#popup-wylq-boundary .wylq-seg-item").off("click").on("click", function () {
                popupMode = $(this).attr("data-mode");
                $("#popup-wylq-boundary .wylq-seg-item").removeClass("active");
                $(this).addClass("active");
            });

            $("#wylq_btn").off("click").on("click", function () {
                var str = $("#popup-wylq-currenttime").text().replace(/-/g, "/").replace(/[^\d/:\s]/g, "");
                var aDate = new Date(str);
                lastRecord = {
                    id: null,
                    desc: "",
                    content: JSON.stringify({
                        datetime: layui.util.toDateString(aDate, "yyyy-MM-dd HH:mm:ss"),
                        boundaryMode: popupMode
                    })
                };
                doOpenWylq(lastRecord);
                layer.close(layerIdx);
            });
        });
    }

    var doOpenWylq = function (record, callback) {
        var data = typeof record.content === "string" ? JSON.parse(record.content) : record.content;
        var aDate = new Date(data.datetime);
        boundaryMode = data.boundaryMode === "lichun" ? "lichun" : "dahan";
        resetToFenxiTab();
        bindChrome();
        runPaipan(aDate, boundaryMode);
        if (callback) callback();
    };

    function getWylqData() {
        return wylqData;
    }

    globalThis.wuyunliuqiView = {
        display: doWuyunliuqi,
        doOpen: doOpenWylq,
        getWylqData: getWylqData
    };

})();
