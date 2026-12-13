/*
 * 吉时雨 (JiShiYu)
 * Copyright (C) 2026 xianbo.chen@gmail.com
 * Licensed under AGPL-3.0
 *
 * 五运六气象意摘要（气候 / 发病倾向），仅供参考，非诊疗。
 */
layui.define(function (exports) {

    var SUI_YUN = {
        "木太过": {
            climate: "风气流行，发生之纪，万物以荣。",
            disease: "易见掉眩、胁痛、怒躁；肝木偏旺，脾胃易受克。"
        },
        "木不及": {
            climate: "委和之纪，生发不及，草木晚荣。",
            disease: "易见中清、胁满、少腹痛；肝气不足，寒湿易侵。"
        },
        "火太过": {
            climate: "炎暑流行，赫曦之纪，热气偏盛。",
            disease: "易见谵妄、疮疡、血溢；心火偏亢，肺金易伤。"
        },
        "火不及": {
            climate: "伏明之纪，暑热不足，寒气间至。",
            disease: "易见胸痛、痞满、悲忧；心气虚弱，水寒易乘。"
        },
        "土太过": {
            climate: "雨湿流行，敦阜之纪，土气厚重。",
            disease: "易见腹满、体重、肢肿；脾湿偏盛，肾水易伤。"
        },
        "土不及": {
            climate: "卑监之纪，化气不足，风寒易至。",
            disease: "易见飨泄、濡泻、四肢不举；脾虚湿困，肝木易乘。"
        },
        "金太过": {
            climate: "燥气流行，坚成之纪，肃杀偏盛。",
            disease: "易见喘咳、鼽嚏、皮肤燥裂；肺金偏亢，肝木易伤。"
        },
        "金不及": {
            climate: "从革之纪，收敛不及，炎火间行。",
            disease: "易见咳喘、鼽衄、皮肤疮疡；肺虚火乘，燥热易扰。"
        },
        "水太过": {
            climate: "寒气流行，流衍之纪，凝肃偏盛。",
            disease: "易见腹满、身寒、厥逆；肾水偏旺，心火易伤。"
        },
        "水不及": {
            climate: "涸流之纪，封藏不足，湿土偏旺。",
            disease: "易见痿厥、洞泻、水肿；肾虚火浮，湿邪易困。"
        }
    };

    var LIU_QI = {
        "厥阴风木": {
            climate: "风木当令，气善动摇，发生敷和。",
            disease: "易见眩晕、抽掣、胁痛、过敏；肝胆、筋膜相关。"
        },
        "少阴君火": {
            climate: "君火主令，暄热渐盛，阳气升发。",
            disease: "易见心烦、咽痛、疮疡、出血；心与小肠相关。"
        },
        "少阳相火": {
            climate: "相火用事，炎暑蒸腾，热势更盛。",
            disease: "易见耳聋、目赤、口苦、热淋；三焦、胆相关。"
        },
        "太阴湿土": {
            climate: "湿土主令，云雨弥漫，土气厚浊。",
            disease: "易见痞满、水肿、倦怠、濡泻；脾肺相关。"
        },
        "阳明燥金": {
            climate: "燥金主令，天气清肃，收敛成象。",
            disease: "易见干咳、便秘、皮肤干燥；肺与大肠相关。"
        },
        "太阳寒水": {
            climate: "寒水主令，严凝闭藏，阳气潜蛰。",
            disease: "易见恶寒、骨痹、厥逆、水肿；膀胱、肾相关。"
        }
    };

    var HE_HUA = {
        "天符": "岁运与司天同气，气专而盛，致病往往急而重。",
        "岁会": "岁运与年支同气，得岁气相会，气较平和而正。",
        "太乙天符": "既天符又岁会，三合为治，气锐而病甚。",
        "同天符": "太过之年岁运与在泉同，气有余而偏胜。",
        "同岁会": "不及之年岁运与在泉同，气弱而得助。",
        "平气": "太过得抑或不及得助，运化近于和平。"
    };

    var DISCLAIMER = "以上据《内经》运气大意撮要，仅供文化与学习参考，不能替代专业诊疗。";

    var obj = {
        suiYun: SUI_YUN,
        liuQi: LIU_QI,
        heHua: HE_HUA,
        disclaimer: DISCLAIMER,
        getSuiYunInfo: function (wuxing, level) {
            if (level === "平气") {
                return {
                    climate: "平气之年，气化近和，灾害较少。",
                    disease: "发病相对缓和，仍当察客主加临与个人体质。"
                };
            }
            return SUI_YUN[wuxing + (level === "太过" ? "太过" : "不及")] || {
                climate: "",
                disease: ""
            };
        },
        getQiInfo: function (qiName) {
            return LIU_QI[qiName] || { climate: "", disease: "" };
        },
        getHeHuaInfo: function (tag) {
            return HE_HUA[tag] || "";
        }
    };

    exports("wuyunliuqi_info", obj);
});
