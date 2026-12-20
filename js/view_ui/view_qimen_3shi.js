/*
    Copyright (C) 2026 xianbo.chen@gmail.com
    Licensed under AGPL-3.0
*/

(function() {

    var qimen3shi_tpl = null;
    var qimen3shiData = null;

    // 太乙十六神：[方位, 神名, 宫数, 行, 列, 是否角位]，角位占 2x2 格
    var TY16 = [
        ["巽", "大炅", "九巽", 1, 1, true], ["巳", "大神", "九巳", 1, 3], ["午", "大威", "二午", 1, 4], ["未", "天道", "二未", 1, 5], ["坤", "大武", "七坤", 1, 6, true],
        ["辰", "太阳", "四辰", 3, 1], ["卯", "高从", "四卯", 4, 1], ["寅", "吕申", "三寅", 5, 1],
        ["申", "武德", "七申", 3, 7], ["酉", "太簇", "六酉", 4, 7], ["戌", "阴主", "六戌", 5, 7],
        ["艮", "和德", "三艮", 6, 1, true], ["丑", "阳德", "八丑", 7, 3], ["子", "地主", "八子", 7, 4], ["亥", "大义", "一亥", 7, 5], ["乾", "阴德", "一乾", 6, 6, true]
    ];
    // 六壬十二支：[地支, 方向, 行, 列]
    var LR12 = [
        ["巳", "top", 2, 3], ["午", "top", 2, 4], ["未", "top", 2, 5],
        ["辰", "left", 3, 2], ["卯", "left", 4, 2], ["寅", "left", 5, 2],
        ["申", "right", 3, 6], ["酉", "right", 4, 6], ["戌", "right", 5, 6],
        ["丑", "bottom", 6, 3], ["子", "bottom", 6, 4], ["亥", "bottom", 6, 5]
    ];
    var QM9 = ["巽", "离", "坤", "震", "中", "兑", "艮", "坎", "乾"];
    // 驿马所在四维宫 -> 外侧对角的格子：[行, 列, 水平对齐, 垂直对齐]
    var MA_CORNER = { "巽": [2, 2, "end", "end"], "坤": [2, 6, "start", "end"], "艮": [6, 2, "end", "start"], "乾": [6, 6, "start", "start"] };
    // 普通格超过 3 项、角格超过 6 项改为两列；超出两列容量时折叠为「+N」
    var CHIP_MAX = 3, CORNER_CHIP_MAX = 6, DENSE_MAX = 8, CORNER_DENSE_MAX = 16;

    function buildLayout(qimenPan, liurenData, taiyiData) {
        var stars16 = taiyiData.stars16 || {};
        var ty = TY16.map(function (t) {
            var corner = !!t[5];
            var stars = stars16[t[0]] || [];
            var chipMax = corner ? CORNER_CHIP_MAX : CHIP_MAX;
            var denseMax = corner ? CORNER_DENSE_MAX : DENSE_MAX;
            var shown = stars, more = 0;
            if (stars.length > denseMax) {
                shown = stars.slice(0, denseMax - 1);
                more = stars.length - shown.length;
            }
            return {
                name: t[1], gong: t[2], row: t[3], col: t[4], span: corner ? 2 : 1, corner: corner,
                dense: stars.length > chipMax, stars: stars, shown: shown, more: more
            };
        });
        var lr = LR12.map(function (t) {
            var zhi = t[0];
            return {
                dir: t[1], row: t[2], col: t[3],
                gan: liurenData.tianganList[zhi], shen: liurenData.guishenList[zhi], jiang: liurenData.yueJiangList[zhi],
                sha: liurenData._12nianshaList[zhi], gong: liurenData._12gongList[zhi], jianchu: qimenPan.tmdh[zhi].jianChu
            };
        });
        var ma = [];
        for (var gua in MA_CORNER) {
            if (qimenPan[gua] && qimenPan[gua].ma) {
                var m = MA_CORNER[gua];
                ma.push({ row: m[0], col: m[1], jx: m[2], ay: m[3] });
            }
        }
        return { ty: ty, lr: lr, qm: QM9, ma: ma };
    }

    // 按容器宽度整体缩放盘面，手机上可再用双指缩放查看细节
    function fitQimen3shiPan(retry) {
        var $wrap = $("#qimen3shipaipan .qm3s-wrap");
        if (!$wrap.length) return;
        // 表格单元格会被盘面撑宽，先隐藏盘面再量可用宽度
        $wrap.css("zoom", 1).hide();
        var avail = $("#qimen3shipaipan").width();
        $wrap.show();
        var natural = $wrap.outerWidth();
        if (!avail || !natural) {
            // 视图尚未显示时宽度为 0，稍后重试
            retry = retry || 0;
            if (retry < 10) setTimeout(function () { fitQimen3shiPan(retry + 1); }, 100);
            return;
        }
        $wrap.css("zoom", Math.min(1, avail / natural));
    }
    $(window).on("resize", function () { fitQimen3shiPan(); });

    function changeYongShen(dateStr){
        var str = dateStr.replace(/-/g, '/').replace(/[^\d/:\s]/g, '');
        var aDate = new Date(str);
        var lr = Lunar.fromDate(aDate);
        var bz = lr.getEightChar();
        var rg = bz.getDayGan();
        var rz = bz.getDayZhi();
        $("#popup-qimen3shi-yongshen-gan-select").val(rg);
        $("#popup-qimen3shi-yongshen-gan-select").change();
        setTimeout(() => {
            $("#popup-qimen3shi-yongshen-zhi-select").val(rz);
        }, 300);
    }

    function showQimen3shi(qimen3shiData){
        if (!qimen3shi_tpl) {
            $.get('templates/qimen3shi_tpl.html?_=1234567890', function (template) {
                qimen3shi_tpl = template;
                showQimen3shi_(qimen3shiData);
            });
        } else {
            showQimen3shi_(qimen3shiData);
        }
    }

    function showQimen3shi_(qimen3shiData) {
        var _qimenData = qimen3shiData.qimen;
        var _6renData = qimen3shiData.da6ren;
        var _taiyiData = qimen3shiData.taiyi;
        var tplData = {
            qimen: _qimenData.qimenPan,
            da6ren: _6renData.data,
            taiyi: _taiyiData,
            layout: buildLayout(_qimenData.qimenPan, _6renData.data, _taiyiData),
        }

        layui.laytpl(qimen3shi_tpl).render(tplData, function (html) {
            $("#qimen3shipaipan").html(html);
        });
        setTimeout(function () { fitQimen3shiPan(); }, 0);

        $("#qimen3shipaipan .qm3s-toolbar > span").on("click", function () {
            $(this).addClass("on").siblings().removeClass("on");
            $("#qimen3shipaipan .qm3s-wrap").removeClass("focus-ty focus-lr focus-qm")
                .addClass($(this).data("focus") ? "focus-" + $(this).data("focus") : "");
        });
        $("#qimen3shipaipan .qm3s-more").closest(".qm3s-ty").on("click", function () {
            $(this).toggleClass("open");
        });

        $("#3shi_sym3c").off("click");
        $("#3shi_sym3c").on("click",function(){
            $("#3shi_sym3c").hide();
            $("#3shi_3c4k").show();
            $("#3shi_3c4k").css("display", "grid");
        })
        $("#3shi_3c4k").off("click");
        $("#3shi_3c4k").on("click",function(){
            $("#3shi_3c4k").hide();
            $("#3shi_sym3c").show();
            $("#3shi_sym3c").css("display", "grid");
        })

        $("#qimen3shi_zhifu").text(_qimenData.zhifu);
        $("#qimen3shi_zhishi").text(_qimenData.zhishi);
        $("#qimen3shi_xunshou").text(_qimenData.xunhead);
        $("#qimen3shi_maxing").text(_qimenData.maxing);
        $("#qimen3shi_kongwang").text(_qimenData.kongwang);
        $("#qimen3shi_yangdun").text((_qimenData.yangDun ? "阳遁" : "阴遁") + _qimenData.jushu + "局");
        $("#qimen3shi_date").text(_6renData.date);
        $("#qimen3shi_jieqi").html(_6renData.jieqiInfo.from + " ~ " + _6renData.jieqiInfo.to);
        $("#qimen3shi_year").html(_6renData.siZhu[0][0] + "<br/>" + _6renData.siZhu[0][1]);
        $("#qimen3shi_month").html(_6renData.siZhu[1][0] + "<br/>" + _6renData.siZhu[1][1]);
        $("#qimen3shi_day").html(_6renData.siZhu[2][0] + "<br/>" + _6renData.siZhu[2][1]);
        $("#qimen3shi_hour").html(_6renData.siZhu[3][0] + "<br/>" + _6renData.siZhu[3][1]);

        $("#qimen3shi_yuejiang").html(_6renData.yuejiang);
        $("#qimen3shi_yeargz").html(_6renData.yearGanzhi);
        $("#qimen3shi_yongshen").html(_6renData.yongShen);
        $("#qimen3shi_guiren").html(_6renData.isDaytime ? "阳贵" : "阴贵");
        $("#qimen3shi_sex").html(_6renData.isMan? "男" : "女");

        $("#qimen3shi_jishu").html(_taiyiData.jishu);
        $("#qimen3shi_zhushuan").html(_taiyiData.zhushuan);
        $("#qimen3shi_keshuan").html(_taiyiData.keshuan);
        $("#qimen3shi_tianma").html(_taiyiData.tianma);
        $("#qimen3shi_taiyi").html(_taiyiData.tygongwei+_taiyiData.guan);
    }
    
    // 奇门三式排盘
    function doQimen3shi() {
        var layerIdx = layer.open({
            type: 1,
            title: "太乙三式排盘",
            closeBtn: 1,
            shadeClose: true,
            anim: 2,
            area: ["var(--max-page-width)", "360px"],
            isOutAnim: false,
            offset: 'b',
            skin: 'popup-qimen6ren-box',
            shade: [0.01, '#000'],
            zIndex: 980,
            content: `
        <div class="popup-qimen6ren-content">
            <div style="margin-top:5px;margin-bottom: 15px;">
                起课时间：<span id="popup-qimen3shi-currenttime" style="color: var(--theme-color);line-height: 1.3; border: 1px solid lightgray;padding: 3px;padding-right:20px;border-radius: 2px;"></span>
                <span style="font-size: 10px;margin-left: -18px;pointer-events: none;">▼</span>
                <span id="popup-qimen3shi-curtimebtn" class="app-cur-time-btn"></span>
            </div>
            <div id="popup-qimen3shi-yearming" style="margin-top:5px; margin-bottom:15px">
                出生年份：
                <select id="popup-qimen3shi-yearming-select" class="popup-meihua-inputctl"></select>
                &nbsp;性别：
                <input type="radio" id="popup-qimen3shi-man" checked name="qimen3shi_sex" value="true" style="width: 16px !important" class="popup-meihua-inputctl">
                <label for="popup-qimen3shi-man">男</label>&nbsp;
                <input type="radio" id="popup-qimen3shi-woman" name="qimen3shi_sex" value="false" style="width: 16px!important" class="popup-meihua-inputctl">
                <label for="popup-qimen3shi-woman">女</label>
            </div>
            <div id="popup-qimen3shi-yongshen" style="margin-top:5px; margin-bottom:15px">
                选择用神：
                <select id="popup-qimen3shi-yongshen-gan-select" class="popup-meihua-inputctl" style="width: 50px !important;">
                    <option value="甲">甲</option>
                    <option value="乙">乙</option>
                    <option value="丙">丙</option>
                    <option value="丁">丁</option>
                    <option value="戊">戊</option>
                    <option value="己">己</option>
                    <option value="庚">庚</option>
                    <option value="辛">辛</option>
                    <option value="壬">壬</option>
                    <option value="癸">癸</option>
                </select>
                <select id="popup-qimen3shi-yongshen-zhi-select" class="popup-meihua-inputctl" style="width: 50px !important;">
                    <option value="子">子</option>
                    <option value="寅">寅</option>
                    <option value="辰">辰</option>
                    <option value="午">午</option>
                    <option value="申">申</option>
                    <option value="戌">戌</option>
                    <option value="亥">亥</option>
                </select>
            </div>
            <div id="popup-qimen3shi-guishentype" style="margin-top:5px; margin-bottom:15px">
                贵神类型：
                <input type="radio" id="popup-qimen3shi-gs1" checked name="qimen3shi_gs" value="1" style="width: 16px !important" class="popup-meihua-inputctl">
                <label for="popup-qimen3shi-gs1">卯酉区分</label>&nbsp;
                <input type="radio" id="popup-qimen3shi-gs2" name="qimen3shi_gs" value="2" style="width: 16px !important" class="popup-meihua-inputctl">
                <label for="popup-qimen3shi-gs2">白昼</label>&nbsp;
                <input type="radio" id="popup-qimen3shi-gs3" name="qimen3shi_gs" value="3" style="width: 16px !important" class="popup-meihua-inputctl">
                <label for="popup-qimen3shi-gs3">夜晚</label>
            </div>
            <div style="margin-top:10px;text-align: center;">
                <button class="app-paipan-button" id="popup-qimen3shi-confirm">开始排盘</button>
            </div>
            <div style="text-align: center;">
                <button id="popup-qimen3shi_recordlist_btn" class="app-paipanlist-button">排盘记录</button>
            </div>            
        </div>
        `
        });

        // 排盘记录按钮点击事件
        $("#popup-qimen3shi_recordlist_btn").off("click");
        $("#popup-qimen3shi_recordlist_btn").on("click", function () {
            var data = {
                "datetime": $("#popup-qimen3shi-currenttime").text(),
                "isman": $("input[name='qimen3shi_sex']:checked").val() === "true",
                "yearMing": parseInt($("#popup-qimen3shi-yearming-select").val(), 10),
                "guirenMethod": parseInt($("input[name='qimen3shi_gs']:checked").val(), 10),
                "yongShen": $("#popup-qimen3shi-yongshen-gan-select").val()+$("#popup-qimen3shi-yongshen-zhi-select").val(),
            }
            var record = {
                "id": "",
                "desc": "",
                "type": 7,
                "content": JSON.stringify(data)
            };
            doOpen(record, function () {
                layui.viewmgr.loadView('view_recordlist', function () {
                    layui.viewmgr.showView('view_recordlist');
                    if (!$("#recordsearchbox").val()) {
                        recordListView.setRecordHandler({
                            type: 7,
                            openListener: doOpen
                        });
                        recordListView.resetFilePageNum();
                        recordListView.display();
                    }
                });
            });
            layer.close(layerIdx);
        });

        var dateRolldate = new RolldateFull({
            el: '#popup-qimen3shi-currenttime',
            value: currentDate,
            dateType: 1,
            format: 'YYYY-MM-DD hh:mm',
            beginYear: 1800,
            endYear: 2199,
            zhaowanzhishi: false,
            showValue: function () {
                return {
                    dateValue: currentDate,
                    wanzhishi: false
                }
            },
            confirm: function (date) {
                var dateStr = layui.util.toDateString(date, "yyyy-MM-dd HH:mm");
                $("#popup-qimen3shi-currenttime").text(dateStr);
                changeYongShen(dateStr);
            },
        });

        var currentDate = layui.util.toDateString(new Date(), "yyyy-MM-dd HH:mm");
        $("#popup-qimen3shi-currenttime").text(currentDate);

        const currentYear = new Date().getFullYear();
        const startYear = 1950;
        const select = document.getElementById("popup-qimen3shi-yearming-select");

        // 遍历从1950到当前年份，并生成option元素
        for (let year = startYear; year <= currentYear; year++) {
            const option = document.createElement("option");
            option.value = year;
            option.text = year + "年(" + getGanzhiYear(year) + ")";
            if (year === 1990) {
                option.selected = true;
            }
            select.appendChild(option);
        }

        $("#popup-qimen3shi-yongshen-gan-select").off("change");
        $("#popup-qimen3shi-yongshen-gan-select").on("change", function () {
            var selectedGan = $(this).val();
            //如果是阳天干，在#popup-qimen3shi-yongshen-zhi-select中添加阳地支，否则添加阴地支
            if (selectedGan === "甲" || selectedGan === "丙" || selectedGan === "戊" || selectedGan === "庚" || selectedGan === "壬") {
                $("#popup-qimen3shi-yongshen-zhi-select").empty();
                var zhiOptions = ["子", "寅", "辰", "午", "申", "戌"];
                zhiOptions.forEach(function (zhi) {
                    var option = document.createElement("option");
                    option.value = zhi;
                    option.text = zhi;
                    $("#popup-qimen3shi-yongshen-zhi-select").append(option);
                })
            }else{
                $("#popup-qimen3shi-yongshen-zhi-select").empty();
                var zhiOptions = ["丑", "卯", "巳", "未", "酉", "亥"];
                zhiOptions.forEach(function (zhi) {
                    var option = document.createElement("option");
                    option.value = zhi;
                    option.text = zhi;
                    $("#popup-qimen3shi-yongshen-zhi-select").append(option);
                })
            }
        })

        changeYongShen(currentDate);

        $("#popup-qimen3shi-curtimebtn").off("click");
        $("#popup-qimen3shi-curtimebtn").on("click", function () {
            var currentDate = layui.util.toDateString(new Date(), "yyyy-MM-dd HH:mm");
            $("#popup-qimen3shi-currenttime").text(currentDate);
        })

        $("#popup-qimen3shi-confirm").on("click", function () {
            var data = {
                "datetime": $("#popup-qimen3shi-currenttime").text(),
                "isman": $("input[name='qimen3shi_sex']:checked").val() === "true",
                "yearMing": parseInt($("#popup-qimen3shi-yearming-select").val(), 10),
                "guirenMethod": parseInt($("input[name='qimen3shi_gs']:checked").val(), 10),
                "yongShen": $("#popup-qimen3shi-yongshen-gan-select").val()+$("#popup-qimen3shi-yongshen-zhi-select").val(),
            }
            var record = {
                "id": "",
                "desc": "",
                "type": 7,
                "content": JSON.stringify(data)
            };
            doOpen(record);
            layer.close(layerIdx);
        });
    }

    function doOpen(record, callback){
        layui.use(['da6ren', 'qimen', 'taiyi'], function () {
            var params = JSON.parse(record.content);
            params.datetime = new Date(params.datetime);

            var _6renData = layui.da6ren.paipan({
                "datetime": params.datetime,
                "realsun": false,
                "diqu": '',
                "isman": params.isman,
                "yearMing": params.yearMing,
                "yueJiangMethod": 1,
                "guirenMethod": params.guirenMethod,
                "guirenSunni": 1,
                "zhanbuTime": "",
                "yongShen": params.yongShen,
            });

            var _qimenData = layui.qimen.paipan(params.datetime, false, false, "", false, false, 0);

            var _taiyiData = layui.taiyi.paipan(params.datetime, false, false, "", false, false, 0, params.yongShen);

            qimen3shiData = {
                params: params,
                qimen: _qimenData,
                da6ren: _6renData,
                taiyi: _taiyiData,
            }
            qimen3shiData.id = record.id;
            showQimen3shi(qimen3shiData);
            layui.viewmgr.showView('view_qimen_3shi');

            if(callback){
                callback(record);
            }
            setTimeout(
                function () {
                    $("#qimen3shi_desc").val(record.desc);
                }, 100
            );
        })
    }

    function doSave(){
        var profile = layui.data('profile');
        if (!profile || !profile.loginuser) {
            layer.msg("您未登录，登录后才能保存.", { time: 2000 });
            return;
        }
        if (!checkItemInput("#qimen3shi_desc")) return;
        var desc = $("#qimen3shi_desc").val();
        var data = {
            "datetime": layui.util.toDateString(qimen3shiData.params.datetime, "yyyy-MM-dd HH:mm:ss"),
            "realsun": false,
            "diqu": "",
            "isman": qimen3shiData.params.isman,
            "yearMing": qimen3shiData.params.yearMing,
            "yueJiangMethod": qimen3shiData.params.yueJiangMethod,
            "guirenMethod": qimen3shiData.params.guirenMethod,
            "guirenSunni": qimen3shiData.params.guirenSunni,
            "zhanbuTime": qimen3shiData.params.zhanbuTime,
            "yongShen": qimen3shiData.params.yongShen,
        };
        var record = {
            "id": qimen3shiData.id||"",
            "uid": layui.data('profile').loginuser.id,
            "desc": desc,
            "type": 7,
            "content": JSON.stringify(data)
        };
        var url = qimen3shiData.id ? "record/update" : "record/add";
        layui.dataservice.request(
            url,
            record,
            function (result) {
                qimen3shiData.id = result.data.id;
                layer.msg("已保存.", { time: 2000 });

            },
            function (result) {
                console.error("[SAVE] " + result.message);
            }
        );
    }
    
    globalThis.qimen3shiView = {
        display: doQimen3shi,
        doOpen: doOpen,
        doSave: doSave
    }
    
})();