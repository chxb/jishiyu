/*
 * 吉时雨 (JiShiYu)
 * Copyright (C) 2026 xianbo.chen@gmail.com
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.
 * See the LICENSE file for more details.
 */

/**
 * 五运六气排盘
 * - 默认大寒交运，排盘前可选立春对照干支
 * - 主运/主气节段始终按大寒体系划分
 */
layui.define(function (exports) {

    var TIANGAN = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
    var DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
    var YANG_GAN = { 甲: 1, 丙: 1, 戊: 1, 庚: 1, 壬: 1 };

    var SUI_YUN_MAP = {
        甲: "土", 己: "土",
        乙: "金", 庚: "金",
        丙: "水", 辛: "水",
        丁: "木", 壬: "木",
        戊: "火", 癸: "火"
    };

    var YUN_TITLE = { 木: "角", 火: "徵", 土: "宫", 金: "商", 水: "羽" };
    var YUN_ORDER = ["木", "火", "土", "金", "水"];
    var WUXING_SHENG = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
    var WUXING_KE = { 木: "土", 火: "金", 土: "水", 金: "木", 水: "火" };

    // 客气序（与主气序不同）
    var KE_QI_ORDER = ["厥阴风木", "少阴君火", "太阴湿土", "少阳相火", "阳明燥金", "太阳寒水"];
    var ZHU_QI_ORDER = ["厥阴风木", "少阴君火", "少阳相火", "太阴湿土", "阳明燥金", "太阳寒水"];
    var QI_WUXING = {
        厥阴风木: "木", 少阴君火: "火", 少阳相火: "火",
        太阴湿土: "土", 阳明燥金: "金", 太阳寒水: "水"
    };
    var QI_SHORT = {
        厥阴风木: "厥阴", 少阴君火: "少阴", 少阳相火: "少阳",
        太阴湿土: "太阴", 阳明燥金: "阳明", 太阳寒水: "太阳"
    };
    var QI_YINYANG = {
        厥阴风木: "一阴", 少阴君火: "二阴", 太阴湿土: "三阴",
        少阳相火: "一阳", 阳明燥金: "二阳", 太阳寒水: "三阳"
    };

    // 司天 / 在泉（年支）
    var SI_TIAN_MAP = {
        子: "少阴君火", 午: "少阴君火",
        丑: "太阴湿土", 未: "太阴湿土",
        寅: "少阳相火", 申: "少阳相火",
        卯: "阳明燥金", 酉: "阳明燥金",
        辰: "太阳寒水", 戌: "太阳寒水",
        巳: "厥阴风木", 亥: "厥阴风木"
    };
    var ZAI_QUAN_MAP = {
        子: "阳明燥金", 午: "阳明燥金",
        丑: "太阳寒水", 未: "太阳寒水",
        寅: "厥阴风木", 申: "厥阴风木",
        卯: "少阴君火", 酉: "少阴君火",
        辰: "太阴湿土", 戌: "太阴湿土",
        巳: "少阳相火", 亥: "少阳相火"
    };

    var ZHI_WUXING_SUIHUI = {
        子: "水", 午: "火", 卯: "木", 酉: "金",
        辰: "土", 戌: "土", 丑: "土", 未: "土"
    };

    var QI_STEP_NAMES = ["初之气", "二之气", "三之气", "四之气", "五之气", "终之气"];
    var YUN_STEP_NAMES = ["初运", "二运", "三运", "四运", "终运"];
    // 大寒年起算一圈的二十四节气（终于次年小寒，不含终点大寒）
    var JIE_QI_24 = [
        "大寒", "立春", "雨水", "惊蛰", "春分", "清明", "谷雨", "立夏",
        "小满", "芒种", "夏至", "小暑", "大暑", "立秋", "处暑", "白露",
        "秋分", "寒露", "霜降", "立冬", "小雪", "大雪", "冬至", "小寒"
    ];

    // 主气边界节气名（起 → 止），终气止于次年大寒
    var ZHU_QI_JIEQI = [
        ["大寒", "春分"],
        ["春分", "小满"],
        ["小满", "大暑"],
        ["大暑", "秋分"],
        ["秋分", "小雪"],
        ["小雪", "大寒"]
    ];

    function pad2(n) {
        return (n < 10 ? "0" : "") + n;
    }

    function parseDateTime(year, month, day, hour, minute, second) {
        if (year == null || year === "") {
            var now = new Date();
            return {
                year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate(),
                hour: now.getHours(), minute: now.getMinutes(), second: now.getSeconds()
            };
        }
        if (year instanceof Date) {
            return {
                year: year.getFullYear(), month: year.getMonth() + 1, day: year.getDate(),
                hour: year.getHours(), minute: year.getMinutes(), second: year.getSeconds()
            };
        }
        if (typeof year === "string") {
            var d = new Date(year.replace(/-/g, "/").replace(/[^\d/:\s]/g, ""));
            return {
                year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(),
                hour: d.getHours(), minute: d.getMinutes(), second: d.getSeconds() || 0
            };
        }
        return {
            year: year, month: month, day: day,
            hour: hour || 0, minute: minute || 0, second: second || 0
        };
    }

    function getJieQiSolar(gregYear, jieQiName) {
        // 取该公历年附近的节气：用相近月份取表更稳
        var monthHint = 6;
        if (jieQiName === "大寒" || jieQiName === "小寒") {
            monthHint = 1;
        } else if (jieQiName === "立春" || jieQiName === "雨水") {
            monthHint = 2;
        } else if (jieQiName === "惊蛰" || jieQiName === "春分" || jieQiName === "清明") {
            monthHint = 3;
        } else if (jieQiName === "谷雨" || jieQiName === "立夏") {
            monthHint = 4;
        } else if (jieQiName === "小满" || jieQiName === "芒种" || jieQiName === "夏至") {
            monthHint = 5;
        } else if (jieQiName === "小暑" || jieQiName === "大暑") {
            monthHint = 7;
        } else if (jieQiName === "立秋" || jieQiName === "处暑" || jieQiName === "白露") {
            monthHint = 8;
        } else if (jieQiName === "秋分" || jieQiName === "寒露" || jieQiName === "霜降") {
            monthHint = 9;
        } else if (jieQiName === "立冬" || jieQiName === "小雪") {
            monthHint = 11;
        } else if (jieQiName === "大雪" || jieQiName === "冬至") {
            monthHint = 12;
        }
        var approx = Solar.fromYmd(gregYear, monthHint, 15);
        var table = approx.getLunar().getJieQiTable();
        var jq = table[jieQiName];
        if (!jq) return null;
        // 若取到的节气不在目标公历年，再向相邻年修正
        if (jq.getYear() !== gregYear) {
            var alt = Solar.fromYmd(gregYear + (jq.getYear() < gregYear ? 1 : -1), monthHint, 15);
            var table2 = alt.getLunar().getJieQiTable();
            if (table2[jieQiName] && table2[jieQiName].getYear() === gregYear) {
                return table2[jieQiName];
            }
        }
        return jq;
    }

    /**
     * 大寒运气年区间：[start, end)
     */
    function getDaHanYearRange(solar) {
        var y = solar.getYear();
        var dahanThis = getJieQiSolar(y, "大寒");
        var dahanNext = getJieQiSolar(y + 1, "大寒");
        var dahanPrev = getJieQiSolar(y - 1, "大寒");
        if (!solar.isBefore(dahanThis) && solar.isBefore(dahanNext)) {
            return { start: dahanThis, end: dahanNext, labelYear: y };
        }
        return { start: dahanPrev, end: dahanThis, labelYear: y - 1 };
    }

    function getLiChunYearRange(solar) {
        var y = solar.getYear();
        var lcThis = getJieQiSolar(y, "立春");
        var lcNext = getJieQiSolar(y + 1, "立春");
        var lcPrev = getJieQiSolar(y - 1, "立春");
        if (!solar.isBefore(lcThis) && solar.isBefore(lcNext)) {
            return { start: lcThis, end: lcNext, labelYear: y };
        }
        return { start: lcPrev, end: lcThis, labelYear: y - 1 };
    }

    /** 运气年干支：取该运气年后紧随立春时刻的干支年 */
    function getYunYearGanZhi(labelYear) {
        var lichun = getJieQiSolar(labelYear, "立春");
        // 立春交节后的干支
        var after = Solar.fromYmdHms(
            lichun.getYear(), lichun.getMonth(), lichun.getDay(),
            lichun.getHour(), lichun.getMinute(), Math.min(59, lichun.getSecond() + 1)
        );
        return after.getLunar().getYearInGanZhiExact();
    }

    function splitGanZhi(gz) {
        return { gan: gz.substring(0, 1), zhi: gz.substring(1, 2) };
    }

    function buildSuiYun(gan) {
        var wuxing = SUI_YUN_MAP[gan];
        var taiGuo = !!YANG_GAN[gan];
        var level = taiGuo ? "太过" : "不及";
        var title = (taiGuo ? "太" : "少") + YUN_TITLE[wuxing];
        return {
            gan: gan,
            wuxing: wuxing,
            level: level,
            taiGuo: taiGuo,
            title: title,
            name: gan + wuxing + level,
            shortName: wuxing + "运" + level
        };
    }

    function isPingQi(suiYun, siTianWx, zaiQuanWx) {
        // 太过被抑：司天克岁运；不及得助：司天生岁运或同气
        if (suiYun.taiGuo) {
            if (WUXING_KE[siTianWx] === suiYun.wuxing) return true;
        } else {
            if (WUXING_SHENG[siTianWx] === suiYun.wuxing) return true;
            if (siTianWx === suiYun.wuxing) return true;
        }
        return false;
    }

    function buildHeHua(suiYun, yearZhi, siTian, zaiQuan) {
        var tags = [];
        var siTianWx = QI_WUXING[siTian];
        var zaiQuanWx = QI_WUXING[zaiQuan];
        var zhiWx = ZHI_WUXING_SUIHUI[yearZhi];
        var tianFu = suiYun.wuxing === siTianWx;
        var suiHui = !!zhiWx && suiYun.wuxing === zhiWx
            && (yearZhi === "子" || yearZhi === "午" || yearZhi === "卯" || yearZhi === "酉"
                || yearZhi === "辰" || yearZhi === "戌" || yearZhi === "丑" || yearZhi === "未");
        // 岁会常限于子午卯酉，土运逢辰戌丑未亦为岁会
        if (suiYun.wuxing === "土") {
            suiHui = yearZhi === "辰" || yearZhi === "戌" || yearZhi === "丑" || yearZhi === "未";
        } else {
            suiHui = (yearZhi === "子" && suiYun.wuxing === "水")
                || (yearZhi === "午" && suiYun.wuxing === "火")
                || (yearZhi === "卯" && suiYun.wuxing === "木")
                || (yearZhi === "酉" && suiYun.wuxing === "金");
        }
        if (tianFu && suiHui) tags.push("太乙天符");
        else if (tianFu) tags.push("天符");
        else if (suiHui) tags.push("岁会");
        if (suiYun.taiGuo && suiYun.wuxing === zaiQuanWx) tags.push("同天符");
        if (!suiYun.taiGuo && suiYun.wuxing === zaiQuanWx) tags.push("同岁会");
        if (isPingQi(suiYun, siTianWx, zaiQuanWx)) tags.push("平气");
        return tags;
    }

    function taiShaoLabel(isTai, wuxing) {
        return (isTai ? "太" : "少") + YUN_TITLE[wuxing];
    }

    /** 大寒年圈上的时间比例 t∈[0,1] */
    function timeFraction(solar, rangeStart, rangeEnd) {
        var startMs = Date.parse(rangeStart.toYmdHms().replace(/-/g, "/"));
        var endMs = Date.parse(rangeEnd.toYmdHms().replace(/-/g, "/"));
        var ms = Date.parse(solar.toYmdHms().replace(/-/g, "/"));
        if (!isFinite(startMs) || !isFinite(endMs) || endMs <= startMs) return 0;
        var t = (ms - startMs) / (endMs - startMs);
        if (t < 0) t = 0;
        if (t > 1) t = 1;
        return t;
    }

    /** 按精确日长平移节气时刻，返回落在哪一天 */
    function solarAddDays(solar, days) {
        var ms = Math.round(days * 86400000);
        var d = new Date(
            solar.getYear(), solar.getMonth() - 1, solar.getDay(),
            solar.getHour(), solar.getMinute(), solar.getSecond()
        );
        d.setTime(d.getTime() + ms);
        return Solar.fromYmdHms(
            d.getFullYear(), d.getMonth() + 1, d.getDate(),
            d.getHours(), d.getMinutes(), d.getSeconds()
        );
    }

    /**
     * 五运交司日（《类经图翼》）：
     * 初运大寒；二运春分后13日；三运芒种后10日；四运处暑后7日；终运立冬后4日。
     * 「后第N日」从节气次日起算第N日，故日历上为节气日 + N + 1
     * （如 2026 春分 3/20 → 4/3，芒种 6/5 → 6/16）。
     */
    function getYunStepStarts(daHanStart, daHanEnd) {
        var y = daHanStart.getYear();
        var starts = [daHanStart];
        var specs = [
            { jieqi: "春分", days: 14 },
            { jieqi: "芒种", days: 11 },
            { jieqi: "处暑", days: 8 },
            { jieqi: "立冬", days: 5 }
        ];
        for (var i = 0; i < specs.length; i++) {
            var jq = getJieQiSolar(y, specs[i].jieqi);
            if (!jq || jq.isBefore(daHanStart)) {
                jq = getJieQiSolar(y + 1, specs[i].jieqi);
            }
            // 按节气「日历日」起算，避免夜间交节时刻导致少一天
            var jqDay = Solar.fromYmd(jq.getYear(), jq.getMonth(), jq.getDay());
            starts.push(solarAddDays(jqDay, specs[i].days));
        }
        return starts;
    }

    /**
     * 主运 / 客运五步
     * - 主运：木→火→土→金→水；太少由岁运在五音链上逆推至角
     * - 客运：依《素问·六元正纪大论》五音周期法——以太少相生排满角→羽一周期，
     *   再以岁运为初运旋转（丙年：太羽、太角、少徵、太宫、少商）
     * - 交运日：大寒 / 春分后13 / 芒种后10 / 处暑后7 / 立冬后4（次日起算）
     */
    function buildYunSteps(suiYun, rangeStart, rangeEnd) {
        var suiIdx = YUN_ORDER.indexOf(suiYun.wuxing);
        // 主运初角太少：岁运太少在五步链上逆推至角
        var zhuStartTai = (suiIdx % 2 === 0) ? !!suiYun.taiGuo : !suiYun.taiGuo;

        // 角→羽 完整五音周期（与该年主运五步相同）
        var cycle = [];
        for (var c = 0; c < 5; c++) {
            var wx = YUN_ORDER[c];
            var tai = (c % 2 === 0) ? zhuStartTai : !zhuStartTai;
            cycle.push({ wuxing: wx, tai: tai, title: taiShaoLabel(tai, wx) });
        }

        var starts = getYunStepStarts(rangeStart, rangeEnd);
        var steps = [];
        for (var i = 0; i < 5; i++) {
            var zhu = cycle[i];
            // 客运：从岁运所在五音起，沿同一周期旋转
            var ke = cycle[(suiIdx + i) % 5];
            var startSolar = starts[i];
            var endSolar = (i === 4) ? rangeEnd : starts[i + 1];
            steps.push({
                index: i,
                name: YUN_STEP_NAMES[i],
                zhu: {
                    wuxing: zhu.wuxing,
                    title: zhu.title,
                    tai: zhu.tai,
                    name: "主" + zhu.title
                },
                ke: {
                    wuxing: ke.wuxing,
                    title: ke.title,
                    tai: ke.tai,
                    name: "客" + ke.title
                },
                start: startSolar.toYmdHms(),
                end: endSolar.toYmdHms(),
                startText: startSolar.toYmd(),
                endText: endSolar.toYmd(),
                startMonth: startSolar.getMonth(),
                startDay: startSolar.getDay(),
                tStart: timeFraction(startSolar, rangeStart, rangeEnd),
                tEnd: timeFraction(endSolar, rangeStart, rangeEnd)
            });
        }
        return steps;
    }

    function buildQiSteps(siTian, zaiQuan, daHanStart, daHanEnd) {
        var siTianIdx = KE_QI_ORDER.indexOf(siTian);
        var steps = [];
        for (var i = 0; i < 6; i++) {
            var keIdx = (siTianIdx - 2 + i + 6) % 6;
            var keName = KE_QI_ORDER[keIdx];
            var zhuName = ZHU_QI_ORDER[i];
            var startName = ZHU_QI_JIEQI[i][0];
            var endName = ZHU_QI_JIEQI[i][1];
            var startSolar, endSolar;
            if (i === 0) {
                startSolar = daHanStart;
            } else {
                startSolar = getJieQiSolar(daHanStart.getYear(), startName);
                if (startSolar.isBefore(daHanStart)) {
                    startSolar = getJieQiSolar(daHanStart.getYear() + 1, startName);
                }
            }
            if (i === 5) {
                endSolar = daHanEnd;
            } else {
                endSolar = getJieQiSolar(daHanStart.getYear(), endName);
                if (!endSolar || endSolar.isBefore(startSolar) || !endSolar.isAfter(startSolar)) {
                    endSolar = getJieQiSolar(daHanStart.getYear() + 1, endName);
                }
            }
            steps.push({
                index: i,
                name: QI_STEP_NAMES[i],
                zhu: {
                    name: zhuName,
                    short: QI_SHORT[zhuName],
                    yinyang: QI_YINYANG[zhuName],
                    wuxing: QI_WUXING[zhuName]
                },
                ke: {
                    name: keName,
                    short: QI_SHORT[keName],
                    yinyang: QI_YINYANG[keName],
                    wuxing: QI_WUXING[keName]
                },
                isSiTian: i === 2,
                isZaiQuan: i === 5,
                jieQiRange: startName + "→" + endName,
                start: startSolar.toYmdHms(),
                end: endSolar.toYmdHms(),
                startText: startSolar.toYmd(),
                endText: endSolar.toYmd(),
                startMonth: startSolar.getMonth(),
                startDay: startSolar.getDay(),
                tStart: timeFraction(startSolar, daHanStart, daHanEnd),
                tEnd: timeFraction(endSolar, daHanStart, daHanEnd)
            });
        }
        return steps;
    }

    function findCurrentIndex(solar, steps) {
        for (var i = 0; i < steps.length; i++) {
            var a = Solar.fromYmdHms.apply(null, parseYmdHms(steps[i].start));
            var b = Solar.fromYmdHms.apply(null, parseYmdHms(steps[i].end));
            if (!solar.isBefore(a) && solar.isBefore(b)) return i;
        }
        // 落在末段终点附近
        return steps.length - 1;
    }

    function parseYmdHms(str) {
        var p = str.split(/[- :]/);
        return [parseInt(p[0], 10), parseInt(p[1], 10), parseInt(p[2], 10),
            parseInt(p[3] || "0", 10), parseInt(p[4] || "0", 10), parseInt(p[5] || "0", 10)];
    }

    function keZhuRelation(keWx, zhuWx) {
        if (keWx === zhuWx) {
            return { code: "same", text: "客主同气，气专力和", brief: "同气，相得" };
        }
        if (WUXING_SHENG[keWx] === zhuWx) {
            return { code: "keShengZhu", text: "客生主，顺而相得", brief: "相得，客生主，顺" };
        }
        if (WUXING_SHENG[zhuWx] === keWx) {
            return { code: "zhuShengKe", text: "主生客，气有相生", brief: "相得，主生客" };
        }
        if (WUXING_KE[keWx] === zhuWx) {
            return { code: "keKeZhu", text: "客克主，气相得中之逆", brief: "相得中之逆，客克主" };
        }
        if (WUXING_KE[zhuWx] === keWx) {
            return { code: "zhuKeKe", text: "主克客，多相忤", brief: "不相得，主克客" };
        }
        return { code: "other", text: "客主加临，当察生克", brief: "当察生克" };
    }

    function yunDisplay(wuxing, level, title) {
        return wuxing + "运" + level + "（" + title + "）";
    }

    function qiDisplay(name, yinyang) {
        return name + "（" + yinyang + "）";
    }

    /** 大寒年圈上的二十四节气刻度（t∈[0,1)） */
    function buildJieQiMarks(daHanStart, daHanEnd) {
        var startMs = Date.parse(daHanStart.toYmdHms().replace(/-/g, "/"));
        var endMs = Date.parse(daHanEnd.toYmdHms().replace(/-/g, "/"));
        if (!isFinite(startMs) || !isFinite(endMs) || endMs <= startMs) return [];
        var marks = [];
        var y0 = daHanStart.getYear();
        for (var i = 0; i < JIE_QI_24.length; i++) {
            var name = JIE_QI_24[i];
            var jq = getJieQiSolar(y0, name);
            if (!jq || jq.isBefore(daHanStart)) {
                jq = getJieQiSolar(y0 + 1, name);
            }
            if (!jq || jq.isBefore(daHanStart) || !jq.isBefore(daHanEnd)) continue;
            var jqMs = Date.parse(jq.toYmdHms().replace(/-/g, "/"));
            var t = (jqMs - startMs) / (endMs - startMs);
            if (t < 0) t = 0;
            if (t >= 1) continue;
            marks.push({
                name: name,
                month: jq.getMonth(),
                day: jq.getDay(),
                t: t
            });
        }
        return marks;
    }

    var obj = {
        /**
         * @param {*} year
         * @param {number} [month]
         * @param {number} [day]
         * @param {number} [hour]
         * @param {number} [minute]
         * @param {number} [second]
         * @param {string} [boundaryMode] 'dahan' | 'lichun'
         */
        paipan: function (year, month, day, hour, minute, second, boundaryMode) {
            var dt = parseDateTime(year, month, day, hour, minute, second);
            var mode = boundaryMode === "lichun" ? "lichun" : "dahan";
            var solar = Solar.fromYmdHms(dt.year, dt.month, dt.day, dt.hour, dt.minute, dt.second || 0);
            var lunar = solar.getLunar();

            // 运段始终按大寒；立春模式仅对照干支年
            var daHanRange = getDaHanYearRange(solar);
            var yearRange = mode === "lichun" ? getLiChunYearRange(solar) : daHanRange;
            var yearGZ = getYunYearGanZhi(yearRange.labelYear);
            if (mode === "lichun") {
                yearGZ = solar.getLunar().getYearInGanZhiExact();
            }
            var gz = splitGanZhi(yearGZ);
            var suiYun = buildSuiYun(gz.gan);
            var siTian = SI_TIAN_MAP[gz.zhi];
            var zaiQuan = ZAI_QUAN_MAP[gz.zhi];
            var heHua = buildHeHua(suiYun, gz.zhi, siTian, zaiQuan);
            if (heHua.indexOf("平气") >= 0) {
                suiYun.level = "平气";
                suiYun.shortName = suiYun.wuxing + "运平气";
                suiYun.name = gz.gan + suiYun.wuxing + "平气";
                suiYun.pingQi = true;
            }

            var yunSteps = buildYunSteps(suiYun, daHanRange.start, daHanRange.end);
            var qiSteps = buildQiSteps(siTian, zaiQuan, daHanRange.start, daHanRange.end);
            var curYun = findCurrentIndex(solar, yunSteps);
            var curQi = findCurrentIndex(solar, qiSteps);
            var curQiStep = qiSteps[curQi];
            var curYunStep = yunSteps[curYun];
            var jiaLin = keZhuRelation(curQiStep.ke.wuxing, curQiStep.zhu.wuxing);

            var prevJq = lunar.getPrevJieQi(false);
            var nextJq = lunar.getNextJieQi(false);
            var jieqiStr = prevJq.getName() + " " + prevJq.getSolar().toYmdHms().slice(0, -3)
                + " ~ " + nextJq.getName() + " " + nextJq.getSolar().toYmdHms().slice(0, -3);

            var dateStr = solar.getYear() + "年" + solar.getMonth() + "月" + solar.getDay() + "日 "
                + solar.getHour() + "时" + pad2(solar.getMinute()) + "分";

            // 大寒交运日柱、时柱
            var jiaoLunar = daHanRange.start.getLunar();
            var jiaoYunDay = jiaoLunar.getDayInGanZhi() + "日、" + jiaoLunar.getTimeInGanZhi() + "时";

            var lunarText = yearGZ + "年" + lunar.getMonthInChinese() + "月" + lunar.getDayInChinese()
                + " " + lunar.getTimeZhi() + "时";

            suiYun.display = yunDisplay(suiYun.wuxing, suiYun.level, suiYun.title);
            var siTianObj = {
                name: siTian,
                short: QI_SHORT[siTian],
                yinyang: QI_YINYANG[siTian],
                wuxing: QI_WUXING[siTian],
                display: qiDisplay(siTian, QI_YINYANG[siTian])
            };
            var zaiQuanObj = {
                name: zaiQuan,
                short: QI_SHORT[zaiQuan],
                yinyang: QI_YINYANG[zaiQuan],
                wuxing: QI_WUXING[zaiQuan],
                display: qiDisplay(zaiQuan, QI_YINYANG[zaiQuan])
            };

            return {
                name: "五运六气",
                datetime: new Date(dt.year, dt.month - 1, dt.day, dt.hour, dt.minute, dt.second || 0),
                date: dateStr,
                lunarText: lunarText,
                jieqi: jieqiStr,
                currentJieQi: prevJq.getName(),
                boundaryMode: mode,
                boundaryLabel: mode === "dahan" ? "大寒" : "立春对照",
                jiaoYunDay: jiaoYunDay,
                yearGanZhi: yearGZ,
                yearGan: gz.gan,
                yearZhi: gz.zhi,
                labelYear: yearRange.labelYear,
                daHanStart: daHanRange.start.toYmdHms(),
                daHanEnd: daHanRange.end.toYmdHms(),
                suiYun: suiYun,
                siTian: siTianObj,
                zaiQuan: zaiQuanObj,
                heHua: heHua,
                yunSteps: yunSteps,
                qiSteps: qiSteps,
                currentYunIndex: curYun,
                currentQiIndex: curQi,
                currentYun: curYunStep,
                currentQi: curQiStep,
                keZhuJiaLin: jiaLin,
                jieQiMarks: buildJieQiMarks(daHanRange.start, daHanRange.end),
                note: "客运按六元正纪五音周期；交运用春分后十三日等"
            };
        }
    };

    exports("wuyunliuqi", obj);
});
