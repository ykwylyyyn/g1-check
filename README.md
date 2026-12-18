# G1 订阅核对

在 iPhone 上手动对照 Apple 订阅和 Google One 会员方案，可选读取已有的 JSON 报告。无需安装证书、启用 HTTPS 解密或重新购买订阅。

## 导入 Shadowrocket

打开「配置 → 模块 → 右上角 ＋」，粘贴下面一行并点「下载」。看到 **G1 Check v2** 后启用它，同一时间只启用一个版本。

```text
https://raw.githubusercontent.com/ykwylyyyn/g1-check/main/v2.module
```

也可在电脑上打开本页，用 iPhone 系统相机扫描二维码。二维码指向同一个模块，若提示「无效的配置 URL」，请用下方的本地新建方式。

![G1 Check v2 安装二维码](install-v2.png)

### 本地新建，跳过远程模块导入

进入「配置 → 模块 → 新建模块」，将下方完整内容粘贴到纯文本编辑页，保存并启用。若已经导入 v2，无需重复添加。

```ini
#!name=G1 Check v2
#!desc=Read-only checklist with embedded HTML page
#!system=ios

[Rule]
IP-CIDR,192.0.2.123/32,DIRECT,no-resolve

[Map Local]
^http://192\.0\.2\.123(?::80)?/g1/?$ data-type=base64 data="PCFkb2N0eXBlIGh0bWw+CjxodG1sIGxhbmc9InpoLUNOIj4KPGhlYWQ+CjxtZXRhIGNoYXJzZXQ9InV0Zi04Ij4KPG1ldGEgbmFtZT0idmlld3BvcnQiIGNvbnRlbnQ9IndpZHRoPWRldmljZS13aWR0aCxpbml0aWFsLXNjYWxlPTEiPgo8bWV0YSBodHRwLWVxdWl2PSJDb250ZW50LVNlY3VyaXR5LVBvbGljeSIgY29udGVudD0iZGVmYXVsdC1zcmMgJ25vbmUnOyBzdHlsZS1zcmMgJ3Vuc2FmZS1pbmxpbmUnOyBzY3JpcHQtc3JjICd1bnNhZmUtaW5saW5lJzsgaW1nLXNyYyBkYXRhOjsgZm9ybS1hY3Rpb24gJ25vbmUnOyBiYXNlLXVyaSAnbm9uZSc7IGNvbm5lY3Qtc3JjICdub25lJyI+CjxsaW5rIHJlbD0iaWNvbiIgaHJlZj0iZGF0YTosIj4KPHRpdGxlPkcxIMK3IOiuoumYheaguOWvuTwvdGl0bGU+CjxzdHlsZT4KKntib3gtc2l6aW5nOmJvcmRlci1ib3h9Ym9keXttYXJnaW46MCBhdXRvO3BhZGRpbmc6MjZweCAxNnB4IDQ0cHg7bWF4LXdpZHRoOjU2MHB4O2ZvbnQ6MTZweC8xLjU1IC1hcHBsZS1zeXN0ZW0sQmxpbmtNYWNTeXN0ZW1Gb250LHNhbnMtc2VyaWY7YmFja2dyb3VuZDojZjJmNWY3O2NvbG9yOiMxNDJkMzl9CmhlYWRlcixmb290ZXJ7cGFkZGluZzowIDRweH1zbWFsbHtmb250OjYwMCAxMnB4IHVpLW1vbm9zcGFjZSxtb25vc3BhY2U7Y29sb3I6IzEyNjg1ZDtsZXR0ZXItc3BhY2luZzoxcHh9CmgxLGgyLHB7bWFyZ2luOjB9aDF7Zm9udC1zaXplOjI5cHg7bWFyZ2luOjZweCAwfWgye2ZvbnQtc2l6ZToxN3B4fXAsZm9vdGVye2ZvbnQtc2l6ZToxNHB4O2NvbG9yOiM1MjY2NzJ9c2VjdGlvbntiYWNrZ3JvdW5kOndoaXRlO2JvcmRlcjoxcHggc29saWQgI2RiZTJlNjtib3JkZXItcmFkaXVzOjE2cHg7cGFkZGluZzoxNnB4O21hcmdpbjoxNHB4IDB9Yntmb250OjYwMCAxM3B4IHVpLW1vbm9zcGFjZSxtb25vc3BhY2U7Y29sb3I6IzEwNzY2ODttYXJnaW4tcmlnaHQ6MTBweH1sYWJlbHtkaXNwbGF5OmJsb2NrO2ZvbnQtc2l6ZToxNHB4O2ZvbnQtd2VpZ2h0OjUwMDttYXJnaW46MTJweCAwIDB9CnNlbGVjdCxidXR0b24sdGV4dGFyZWEsLnBpY2t7Zm9udDppbmhlcml0O2ZvbnQtc2l6ZToxNnB4O3dpZHRoOjEwMCU7cGFkZGluZzoxMHB4O2JvcmRlcjoxcHggc29saWQgI2NiZDhkZTtib3JkZXItcmFkaXVzOjEwcHg7YmFja2dyb3VuZDojZmZmO2NvbG9yOiMxODM1NDM7bWluLWhlaWdodDo0NnB4O21hcmdpbi10b3A6NXB4fQpidXR0b24sLnBpY2t7Y3Vyc29yOnBvaW50ZXI7ZGlzcGxheTpibG9jazt0ZXh0LWFsaWduOmNlbnRlcjtmb250LXdlaWdodDo2MDA7Y29sb3I6IzEyNjg1ZDtiYWNrZ3JvdW5kOiNlZGY4ZjU7Ym9yZGVyLWNvbG9yOiNjY2U2ZGY7cG9zaXRpb246cmVsYXRpdmV9CiNpbnB1dHtwb3NpdGlvbjphYnNvbHV0ZTtpbnNldDowO3dpZHRoOjEwMCU7b3BhY2l0eTowO2N1cnNvcjpwb2ludGVyfSNjb3B5e2JhY2tncm91bmQ6IzEyNjg1ZDtjb2xvcjp3aGl0ZX0jY2xlYXJ7Ym9yZGVyOjA7YmFja2dyb3VuZDpub25lO2NvbG9yOiM1MzY5NzZ9dGV4dGFyZWF7Zm9udDoxNHB4LzEuNjUgdWktbW9ub3NwYWNlLG1vbm9zcGFjZTtyZXNpemU6dmVydGljYWw7YmFja2dyb3VuZDojZjVmOGY5fQojbXNne3BhZGRpbmctdG9wOjhweH0jdmVyZGljdHtmb250LXNpemU6MThweDtsaW5lLWhlaWdodDoxLjQ7bWFyZ2luOjZweCAwO2ZvbnQtd2VpZ2h0OjY1MH0jc3VtbWFyeXtib3JkZXItbGVmdDo0cHggc29saWQgIzE1NzM2Nn0jc3VtbWFyeS53YXJue2JvcmRlci1sZWZ0LWNvbG9yOiNiOTYwMTZ9Lndhcm4gI3ZlcmRpY3R7Y29sb3I6IzkzNDUwYX0KPC9zdHlsZT48L2hlYWQ+PGJvZHk+CjxoZWFkZXI+PHNtYWxsPkcxIC8g5pys5py65Y+q6K+7IMK3IDEuMDwvc21hbGw+PGgxPuiuoumYheaguOWvuTwvaDE+PHA+5a+554WnIGlQaG9uZSDph4znmoTlt7LmnInorqLpmIXlkozotKblj7fmnYPnm4rjgILml6DpnIDlj5HotbfotK3kubDvvIzml6DpnIDnmbvlvZXmraTpobXpnaLjgII8L3A+PC9oZWFkZXI+CjxzZWN0aW9uPjxoMj48Yj4wMTwvYj7nvZHpobXmlLnlhpnorrDlvZU8L2gyPgo8cD7lj6/pgInjgILku4Xmj5Dlj5bml6fniYjmiqXlkYrkuK3nmoTnirbmgIHjgIHml7bpl7TlkozmrKHmlbDvvIzljp/mlofku7bor7fnlZnlnKjmnKzmnLrjgII8L3A+CjxsYWJlbCBjbGFzcz0icGljayI+6YCJ5oup5bey5pyJ55qEIEcxIOaKpeWRiu+8iEpTT07vvIk8aW5wdXQgaWQ9ImlucHV0IiB0eXBlPSJmaWxlIiBhY2NlcHQ9Ii5qc29uLGFwcGxpY2F0aW9uL2pzb24iIGFyaWEtbGFiZWw9IumAieaLqeW3suacieeahCBHMSDmiqXlkYoiPjwvbGFiZWw+CjxwIGlkPSJtc2ciIHJvbGU9InN0YXR1cyI+5pyq5a+85YWl44CC5Y+v5Lul6Lez6L+H6L+Z5LiA5q2l44CCPC9wPjwvc2VjdGlvbj4KPHNlY3Rpb24+PGgyPjxiPjAyPC9iPkFwcGxlIOiuoumYhTwvaDI+CjxwPuaJk+W8gOOAjOiuvue9riDihpIg5L2g55qE5aeT5ZCNIOKGkiDorqLpmIXjgI3vvIzmn6XnnIvlr7nlupTnmoTorqLpmIXor6bmg4XjgILlt7LlhbPpl63nu63orqLkvYblsJrmnKrliLDmnJ/nmoTvvIzku43pgInmnInmlYjjgII8L3A+CjxsYWJlbD7lvZPliY3nirbmgIE8c2VsZWN0IGlkPSJhcHBsZSI+PG9wdGlvbj7mnKrmoLjlr7k8L29wdGlvbj48b3B0aW9uPuacieaViOacn+WGhTwvb3B0aW9uPjxvcHRpb24+5bey5Yiw5pyfPC9vcHRpb24+PG9wdGlvbj7mnKrmib7liLDorqLpmIU8L29wdGlvbj48b3B0aW9uPuWPqueci+WIsOi0reS5sOW8ueeqlzwvb3B0aW9uPjxvcHRpb24+54q25oCB5LiN5piO56GuPC9vcHRpb24+PC9zZWxlY3Q+PC9sYWJlbD4KPC9zZWN0aW9uPgo8c2VjdGlvbj48aDI+PGI+MDM8L2I+R29vZ2xlIE9uZSDotKblj7c8L2gyPgo8cD7lnKjlrpjmlrkgQXBwIOafpeeci+W9k+WJjeS8muWRmOaWueahiOOAguivt+aguOWvueS8muWRmOWQjeensOS4juWuuemHj++8jOmBv+WFjeaKiuWutuW6reWFseS6q+WuuemHj+W9k+S9nOacrOS6uui0reS5sOOAgjwvcD4KPGxhYmVsPuaYr+WQpuS4uuW9k+aXtuiuoumYheeahCBHb29nbGUg6LSm5Y+3PHNlbGVjdCBpZD0iYWNjb3VudCI+PG9wdGlvbj7mnKrnoa7orqQ8L29wdGlvbj48b3B0aW9uPuW3suehruiupOebuOWQjDwvb3B0aW9uPjxvcHRpb24+5LiN5ZCM6LSm5Y+3PC9vcHRpb24+PC9zZWxlY3Q+PC9sYWJlbD4KPGxhYmVsPuS4jiBBcHBsZSDorqLpmIXor6bmg4Xlr7nnhac8c2VsZWN0IGlkPSJwbGFuIj48b3B0aW9uPuacquaguOWvueaIluaXoOazleavlOi+gzwvb3B0aW9uPjxvcHRpb24+5b2T5YmN5pa55qGI55u456ymPC9vcHRpb24+PG9wdGlvbj7lvZPliY3mlrnmoYjkuI3lkIw8L29wdGlvbj48b3B0aW9uPuayoeacieWvueW6lOadg+ebijwvb3B0aW9uPjxvcHRpb24+5p2l6Ieq5a625bqt5YWx5LqrPC9vcHRpb24+PC9zZWxlY3Q+PC9sYWJlbD4KPC9zZWN0aW9uPgo8c2VjdGlvbiBpZD0ic3VtbWFyeSIgYXJpYS1saXZlPSJwb2xpdGUiPjxzbWFsbD7moLjlr7nnu5Pmnpw8L3NtYWxsPjxkaXYgaWQ9InZlcmRpY3QiPuetieW+heaguOWvuTwvZGl2PjxwIGlkPSJndWlkZSI+PC9wPgo8bGFiZWw+6ISx5pWP5pGY6KaBPHRleHRhcmVhIGlkPSJvdXQiIHJvd3M9IjEwIiByZWFkb25seSBzcGVsbGNoZWNrPSJmYWxzZSI+PC90ZXh0YXJlYT48L2xhYmVsPgo8YnV0dG9uIGlkPSJjb3B5Ij7lpI3liLbmoLjlr7nnu5Pmnpw8L2J1dHRvbj48cCBpZD0ibm90aWNlIiByb2xlPSJzdGF0dXMiPjwvcD48YnV0dG9uIGlkPSJjbGVhciI+5riF56m65pys6aG1PC9idXR0b24+PC9zZWN0aW9uPgo8Zm9vdGVyPuacrOmhteS4jei/nuaOpSBBcHBsZSDmiJYgR29vZ2xl77yM5LiN5L+d5a2Y6KGo5Y2V44CC5Yi35paw5Lya5riF56m66L6T5YWl44CC572R6aG15pu/5o2i5qyh5pWw5peg5rOV6K+B5piO5Y6f55Sf6LSt5Lmw6LCD55So44CB5Lqk5piT562+5ZCN5oiW5pyN5Yqh56uv6aqM5Y2V57uT5p6c44CCPC9mb290ZXI+CjxzY3JpcHQ+Cid1c2Ugc3RyaWN0JzsKY29uc3QgZWw9aWQ9PmRvY3VtZW50LmdldEVsZW1lbnRCeUlkKGlkKTsKY29uc3Qga2V5cz1bJ2FwcGxlJywnYWNjb3VudCcsJ3BsYW4nXTsKbGV0IHdlYj0n5pyq5o+Q5L6bJywgc2VxPTA7CmZ1bmN0aW9uIHN1bW1hcnkocil7CiBpZighciB8fCByLnNjaGVtYVZlcnNpb24hPT0xIHx8IHR5cGVvZiByLnJlcG9ydFZlcnNpb24hPT0nc3RyaW5nJyB8fCAhci50ZXN0IHx8ICFyLnNjYW4pIHRocm93IEVycm9yKCk7CiBpZihyLnN0b3JhZ2VBdmFpbGFibGU9PT1mYWxzZSkgcmV0dXJuICfljp/mqKHlnZflrZjlgqjkuI3lj6/nlKgnOwogY29uc3QgdD1yLnRlc3QsIG49dC5oaXRDb3VudDsKIGNvbnN0IGxhYmVscz1uZXcgTWFwKFtbJ3Jld3JpdHRlbicsJ+iEmuacrOiusOW9leW3suabv+aNoiddLFsnbm8tbWF0Y2gnLCfmnKrlkb3kuK3op4TliJknXSxbJ2NvbmZpZy1lcnJvcicsJ+mFjee9ruW8guW4uCddLFsnbm9uLXRleHQnLCfpnZ7mlofmnKzlk43lupQnXSxbJycsJ+ayoeacieaJp+ihjOiusOW9lSddXSk7CiBpZighbGFiZWxzLmhhcyh0LnN0YXR1cyl8fCFOdW1iZXIuaXNTYWZlSW50ZWdlcihuKXx8bjwwKXRocm93IEVycm9yKCk7CiBpZigodC5zdGF0dXM9PT0ncmV3cml0dGVuJykhPT0obj4wKSkgcmV0dXJuICforqHmlbDkuI7nirbmgIHlhrLnqoHvvIzml6Dms5XliKTmlq0nOwogbGV0IHdoZW49J+aXtumXtOacquefpSc7CiBpZih0eXBlb2YgdC51cGRhdGVkQXQ9PT0nc3RyaW5nJyAmJiAvXlxkezR9LVxkezJ9LVxkezJ9VFxkezJ9OlxkezJ9OlxkezJ9XC5cZHszfVokLy50ZXN0KHQudXBkYXRlZEF0KSAmJiBOdW1iZXIuaXNGaW5pdGUoRGF0ZS5wYXJzZSh0LnVwZGF0ZWRBdCkpKXsKICAgY29uc3QgZD1uZXcgRGF0ZSh0LnVwZGF0ZWRBdCk7CiAgIHdoZW49ZC50b0lTT1N0cmluZygpPT09dC51cGRhdGVkQXQgPyBkLnRvSVNPU3RyaW5nKCkuc2xpY2UoMCwxOSkucmVwbGFjZSgnVCcsJyAnKSsnIFVUQycgOiAn5pe26Ze05peg5pWIJzsKIH0KIHJldHVybiBsYWJlbHMuZ2V0KHQuc3RhdHVzKSsnIMK3ICcrbisnIOasoSDCtyAnK3doZW47Cn0KZnVuY3Rpb24gY2hlY2soYSxjLHApewogaWYoYz09PTIpIHJldHVybiBbJ+i0puWPt+S4jeWQjCcsJ+WIh+WbnuiuoumYheaXtuS9v+eUqOeahCBHb29nbGUg6LSm5Y+35YaN5qC45a+544CCJyx0cnVlXTsKIGlmKHA9PT00KXJldHVybiBbJ+WtmOWcqOWutuW6reWFseS6qycsJ+WFseS6q+adg+ebiuS4jeiDveeUqOS6juehruiupOacrOS6uueahOi0reS5sOW9kuWxnuOAgicsdHJ1ZV07CiBpZihhPT09NClyZXR1cm4gWyfku4XnnIvliLDotK3kubDlvLnnqpcnLCflvLnnqpfml6Dms5Xor4HmmI7kuqTmmJPlrozmiJDjgILor7fmn6XnnIvlt7LmnInorqLpmIXlkozotK3kubDljoblj7LjgIInLHRydWVdOwogaWYoYT09PTB8fGE9PT01KXJldHVybiBbJ+etieW+heaguOWvuSBBcHBsZSDorqLpmIUnLCfor7flhYjnoa7orqTorqLpmIXmmK/lkKbku43lnKjmnInmlYjmnJ/lhoXjgIInXTsKIGlmKGMhPT0xKXJldHVybiBbJ+i0puWPt+W9kuWxnuW+heehruiupCcsJ+WFiOehruiupOW9k+WJjeeZu+W9leeahCBHb29nbGUg6LSm5Y+344CCJ107CiBpZihhPT09MSl7CiAgIGlmKHA9PT0xKXJldHVybiBbJ+S4pOerr+aYvuekuuebuOespicsJ+aMieS9oOWhq+WGmeeahOeKtuaAge+8jOS4pOerr+aYvuekuuS4gOiHtOOAguaXoOazleehruiupOaYr+WQpuadpeiHquWQjOS4gOeslOS6pOaYk+OAgiddOwogICBpZihwPT09Mnx8cD09PTMpcmV0dXJuIFsn5Lik56uv5pi+56S65pyJ5beu5byCJywn5qC45a+555Sf5pWI5pel5pyf5ZKM6LSt5Lmw5omA55So55qEIEFwcOOAguS4jeimgemHjeWkjei0reS5sO+8jOS7jeacieW3ruW8guivt+iBlOezu+WumOaWueaUr+aMgeOAgicsdHJ1ZV07CiAgIHJldHVybiBbJ0FwcGxlIOerr+aYvuekuuacieaViCcsJ+i/mOmcgOWvueeFpyBHb29nbGUgT25lIOW9k+WJjeS8muWRmOaWueahiOOAgiddOwogfQogcmV0dXJuIFthPT09Mj8n5omA6YCJIEFwcGxlIOiuoumYheW3suWIsOacnyc6J+acquaJvuWIsOWvueW6lOeahCBBcHBsZSDorqLpmIUnLCfmoLjlr7notK3kubDmuKDpgZPjgIHotK3kubDljoblj7Llkozlhbbku5borqLpmIXmnaXmupDjgILml6Dms5XnlLHmraTliKTmlq3mnI3liqHnq6/mmK/lkKbmi5Lnu53kuqTmmJPjgIInLHRydWVdOwp9CmZ1bmN0aW9uIGRyYXcoKXsKIGNvbnN0IFt0aXRsZSxoaW50LHdhcm5dPWNoZWNrKC4uLmtleXMubWFwKGs9PmVsKGspLnNlbGVjdGVkSW5kZXgpKTsKIGVsKCd2ZXJkaWN0JykudGV4dENvbnRlbnQ9dGl0bGU7ZWwoJ2d1aWRlJykudGV4dENvbnRlbnQ9aGludDsKIGVsKCdzdW1tYXJ5JykuY2xhc3NMaXN0LnRvZ2dsZSgnd2FybicsISF3YXJuKTtlbCgnbm90aWNlJykudGV4dENvbnRlbnQ9Jyc7CiBlbCgnb3V0JykudmFsdWU9WydHMSDorqLpmIXmoLjlr7kgLyDmnKzlnLDmkZjopoEnLCfnvZHpobXorrDlvZUgICcrd2ViLCdBcHBsZSDorqLpmIXvvIjmiYvliqjvvIkgICcrZWwoJ2FwcGxlJykudmFsdWUsJ0dvb2dsZSDotKblj7fvvIjmiYvliqjvvIkgICcrZWwoJ2FjY291bnQnKS52YWx1ZSwn5pa55qGI5a+554Wn77yI5omL5Yqo77yJICAnK2VsKCdwbGFuJykudmFsdWUsJ+e7k+iuuiAgJyt0aXRsZSwnU3RvcmVLaXQg6LCD55So5LiO5Lqk5piT5ZWG5ZOBIElEICDmnKrop4LmtYsnLCdHb29nbGUg5ZCO5Y+w6aqM5Y2V5LiO5ZWG5ZOB5pig5bCEICDmnKrop4LmtYsnLCfnvZHpobXorrDlvZXkuI7kuqTmmJPlhbPogZQgIOacquivgeWuniddLmpvaW4oJ1xuJyk7Cn0Ka2V5cy5mb3JFYWNoKGs9PntlbChrKS5vbmNoYW5nZT1kcmF3fSk7CmVsKCdpbnB1dCcpLm9uY2hhbmdlPWFzeW5jIGZ1bmN0aW9uKCl7CiBjb25zdCBmaWxlPXRoaXMuZmlsZXNbMF07aWYoIWZpbGUpcmV0dXJuOwogY29uc3QgaWQ9KytzZXE7dGhpcy52YWx1ZT0nJzt3ZWI9J+ivu+WPluS4rSc7ZWwoJ21zZycpLnRleHRDb250ZW50PXdlYjtkcmF3KCk7CiB0cnl7CiAgIGlmKGZpbGUuc2l6ZT4yMDk3MTUyKSB0aHJvdyBFcnJvcigpOwogICBjb25zdCByZXBvcnQ9SlNPTi5wYXJzZSgoYXdhaXQgZmlsZS50ZXh0KCkpLnJlcGxhY2UoL15cdUZFRkYvLCcnKSk7CiAgIGlmKHNlcSE9PWlkKXJldHVybjsKICAgd2ViPXN1bW1hcnkocmVwb3J0KTtlbCgnbXNnJykudGV4dENvbnRlbnQ9J+acgOi/keS4gOasoeaWueahiOmhteiusOW9lSDCtyAnK3dlYjsKIH1jYXRjaChlKXsKICAgaWYoc2VxIT09aWQpcmV0dXJuOwogICB3ZWI9J+aXoOWPr+eUqOiusOW9lSc7ZWwoJ21zZycpLnRleHRDb250ZW50PSfml6Dms5Xor7vlj5bjgILor7fpgInmi6kgMiBNQiDku6XlhoXnmoTljp/mqKHlnZfmiqXlkYogSlNPTu+8jOaIlui3s+i/h+OAgic7CiB9ZHJhdygpOwp9OwplbCgnY29weScpLm9uY2xpY2s9YXN5bmMoKT0+ewogY29uc3Qgbz1lbCgnb3V0Jyk7bGV0IG9rPWZhbHNlOwogby5mb2N1cygpO28uc2VsZWN0KCk7by5zZXRTZWxlY3Rpb25SYW5nZSgwLG8udmFsdWUubGVuZ3RoKTsKIHRyeXtvaz1kb2N1bWVudC5leGVjQ29tbWFuZCgnY29weScpfWNhdGNoKGUpe30KIGlmKCFvayAmJiBuYXZpZ2F0b3IuY2xpcGJvYXJkKXRyeXthd2FpdCBuYXZpZ2F0b3IuY2xpcGJvYXJkLndyaXRlVGV4dChvLnZhbHVlKTtvaz10cnVlfWNhdGNoKGUpe30KIGVsKCdub3RpY2UnKS50ZXh0Q29udGVudD1vaz8n5bey5aSN5Yi26ISx5pWP5pGY6KaB44CCJzon6K+36ZW/5oyJ5LiK5pa55pGY6KaB77yM6YCJ5oup5YWo6YCJ5bm25aSN5Yi244CCJzsKfTsKZnVuY3Rpb24gcmVzZXQoKXsKICsrc2VxO3dlYj0n5pyq5o+Q5L6bJztrZXlzLmZvckVhY2goaz0+ZWwoaykuc2VsZWN0ZWRJbmRleD0wKTsKIGVsKCdpbnB1dCcpLnZhbHVlPScnO2VsKCdtc2cnKS50ZXh0Q29udGVudD0n5pyq5a+85YWl44CC5Y+v5Lul6Lez6L+H6L+Z5LiA5q2l44CCJztkcmF3KCk7Cn0KZWwoJ2NsZWFyJykub25jbGljaz1yZXNldDtyZXNldCgpOwo8L3NjcmlwdD48L2JvZHk+PC9odG1sPgo=" header="Content-Type:text/html" status-code=200
```

### 打开核对页

连接 Shadowrocket，使用「配置」路由，在 Safari 地址栏输入 `http://192.0.2.123/g1`。保留开头的 `http://`。看到「订阅核对」就说明页面已加载。

### 区分导入和显示问题

- 仍提示「无效的配置 URL」时，可在同一模块下载入口试用下面的最小测试模块。只需看列表里是否出现 **G1 Import Test**，无需启用，用完即可删除。它只有一条规则，不提供核对页面。
- 测试模块也失败时，在 Safari 打开测试直链，查看能否获得第一行为 `#!name=G1 Import Test` 的纯文本文件。若出现登录页、错误页或连接失败，请先检查当前网络对 GitHub Raw 的访问。若能看到文本，记录 Shadowrocket 版本与报错界面。
- 仅测试模块可以导入时，优先检查本地映射的格式与客户端支持情况。若 v2 可以导入但页面打不开，检查模块是否启用、全局路由是否为「配置」、Safari 是否自动跳转到 HTTPS，以及是否同时启用了旧版模块。仍无法判断时，用下方的本地映射自检模块。

```text
https://raw.githubusercontent.com/ykwylyyyn/g1-check/main/test.module
```

若 v2 可以导入但页面打不开，可用下面的本地映射自检模块进一步区分：它只在 `http://192.0.2.123/g1` 返回一行 `G1 SELFTEST OK`，不联网、不提供核对页。启用它并访问核对地址：能显示说明本地映射链路正常，问题在页面模块本身；不能显示则检查模块是否启用、全局路由是否为「配置」，以及 Safari 是否自动升级为 HTTPS。

```text
https://raw.githubusercontent.com/ykwylyyyn/g1-check/main/selftest.module
```

## G1 ACQ Plus 一体化模块（改写 + 管理页 + 实时诊断）

这一个模块内置了 [Dgkncn/g1-acq-plus](https://github.com/Dgkncn/g1-acq-plus) `v9.7.0` 的改写脚本、管理页脚本（保留原仓库署名），并增加了实时诊断页。**只需要安装这一个模块，不需要再单独安装 G1 ACQ Plus 或 G1 Check 模块。**

```text
https://raw.githubusercontent.com/ykwylyyyn/g1-check/main/g1-acq-diag.sgmodule
```

若 Raw 脚本地址访问失败，改用 jsDelivr 版本（模块和脚本都走 jsDelivr）：

```text
https://cdn.jsdelivr.net/gh/ykwylyyyn/g1-check@main/g1-acq-diag-jsdelivr.sgmodule
```

### 扫码安装

二维码内容是 `shadowrocket://install?module=...`，用 iPhone 系统相机扫描后会直接提示「在 Shadowrocket 中打开」，确认后由 Shadowrocket 下载并安装模块。

Raw 版二维码：

![G1 ACQ Diag Raw 安装二维码](install-acq-diag-raw.png)

jsDelivr 版二维码（Raw 打不开时用）：

![G1 ACQ Diag jsDelivr 安装二维码](install-acq-diag-jsdelivr.png)

如果相机没有弹出 Shadowrocket：打开 Shadowrocket 首页左上角扫码，或回到本页复制上面的模块 URL，在「配置 → 模块 → ＋」里粘贴下载。

启用 **G1 ACQ Diag** 后，它提供三部分功能：

- 改写脚本：拦截 `one.google.com` 方案页响应，按映射替换 SKU；
- 管理页：`https://one.google.com/g1-sku-report`（映射模板、编辑、抓包日志）；
- 诊断页：`http://192.0.2.123/g1diag` 或 HTTPS 备用 `https://one.google.com:8443/g1diag`。

如果之前装过 **G1 ACQ Plus** 或旧版 **G1 ACQ Diag**，请关闭或删除旧模块，避免重复的改写脚本和报告脚本同时运行。

### 打开诊断页

```text
http://192.0.2.123/g1diag
```

如果这个 HTTP 页面白屏（部分 Shadowrocket 版本对纯 HTTP 的 `http-request` 响应支持不稳定），改用同一模块的 HTTPS 入口（需要开启 HTTPS 解密并信任 Shadowrocket 证书）：

```text
https://one.google.com:8443/g1diag
```

白屏时按这个顺序判断：

- 打开 `http://192.0.2.123/g1diag?ping=1`（或 HTTPS 入口的 `?ping=1`）。显示 `G1 DIAG OK` 说明脚本已生效；也是白屏说明脚本没有被调用。
- 再打开 `?format=json`。能看到 JSON 说明脚本和报告生成正常，问题在 HTML 页面渲染。
- 打开 `https://one.google.com/g1-sku-report`。如果它也是白屏，先检查模块是否启用、HTTPS 解密/证书、全局路由是否为「配置」，而不是诊断页。
- 确认 **G1 ACQ Diag** 已启用、全局路由为「配置」、VPN 已连接；如果 Safari 把 `http://` 自动升级成了 `https://`，直接改用上面的 `:8443` 入口。

页面读取本模块内置改写脚本的映射、日志和测试记录，实时显示：是否抓到 `one.google.com` 响应、是否命中方案页端点、响应里有没有源 SKU、映射是否真的替换成功、目标 SKU 的已知状态；还可以发起一次链路探测，并记录 App Store 付款框的实际结果（显示目标价、原价、交易未完成、无弹窗等）。

注意：

- 本模块自带改写/报告脚本，按 g1-acq-plus `v9.7.0` 的持久化键（`g1.sku.mappings.v1`、`g1.debug.logs.v1`、`g1.pro.annual.test.v1`、`g1.sku.scan.v1`）读写，不再依赖外部 g1-acq-plus 模块。
- 诊断页 HTTP 入口不需要 MITM；HTTPS 入口、改写和管理页需要 HTTPS 解密和已信任的证书。
- **StoreKit 付款框不经过 `one.google.com`，Shadowrocket 看不到**；最终购买结果需要在页面第②步人工记录。
- 仓库 2026-12-06 公告：所有 Ultra（20TB / 30TB）开通方法已全部失效。诊断页按最新公告判断，同时保留人工实测记录入口。

### 自动同步到 GitHub（可选）

模块内置 `type=cron` 同步脚本：每 5 分钟检查一次，把诊断快照（链路状态、诊断结论、最近 10 条日志、映射、人工记录）作为评论追加到私有仓库 `ykwylyyyn/g1-acq-logs` 的 issue #1。只有内容变化时才上传。

1. 在 GitHub 创建 fine-grained PAT：Repository access 只选 `g1-acq-logs`；Permissions 给 **Issues: Read and write**；生成后复制。
2. 手机打开诊断页 → 「自动同步到 GitHub」→ 勾选启用 → 粘贴 Token → 保存 → 点「立即同步」。
3. 成功后页面显示 `ok 201`，并可在 `https://github.com/ykwylyyyn/g1-acq-logs/issues/1` 看到新评论。

Token 只保存在手机 Shadowrocket 的持久化存储，不会显示在页面、日志或公开仓库。要停止同步，取消勾选并保存即可。

### 候选 SKU 槽位测试（可选）

诊断页 → 「候选 SKU 槽位测试」可以把候选目标 SKU 映射到当前方案页的源槽位，观察 StoreKit 是否显示价格：

1. 候选 SKU 每行一个（例如 `com.google.one.30tb.m`、`com.google.GoogleMobile.30tb.m`、`g1.ios.20tb.m` 等）；
2. 源槽位默认已填 `g1.ios.30tb.ai.pro.m`、`g1.ios.20tb.m.v2`、`g1.ios.2tb.ai.m` 等，可按需修改；
3. 点「开始本轮测试」→ 页面会备份当前映射并写入测试映射；
4. 彻底划掉 Google One / Google App，重新打开并进入方案页；看哪些槽位显示价格，回到诊断页看「最新改写」是否命中；
5. 候选多于槽位时点「下一轮」；测完点「恢复测试前映射」还原。

注意：

- 测试只改映射，**不会发起购买**；只观察价格/报错，不要确认付款；
- 一次最多 10 个槽位，不是批量枚举；
- 显示价格只说明 StoreKit 认识该 SKU，不代表一定能买（30TB 显示 ₺8,999.99 后仍 `Unable to Complete Purchase` 就是例子）；
- 真正的批量扫描需要越狱/TrollStore + Frida hook Google One 的 StoreKit 查询，普通 Shadowrocket 做不到。

完整的工作链路、失效原因和页面读数说明见 [G1-ACQ-诊断与失效分析.md](G1-ACQ-诊断与失效分析.md)。

## 如何核对

- 选择已有的 G1 JSON 报告（可跳过，最大 2 MiB）。只显示最近一次网页改写的状态、时间和次数。
- 在「设置 → 你的姓名 → 订阅」查看 Apple 订阅是否有效，再到 Google One 确认账号和会员方案。回到核对页手动选择对应状态。
- 点「复制核对结果」获取摘要。若 Safari 限制剪贴板，可长按文本全选复制。点「清空本页」清除当前输入，原始文件不受影响。

**结果仅反映你选定的状态。** 页面无法直接读取 StoreKit 原生调用、交易商品 ID 或 Google 的服务端验单记录。即使两端显示相符，也无法确认它们来自同一笔交易。

## 隐私与版本

- [v2.module](v2.module) 只为 `192.0.2.123/32` 添加直连规则，映射仅匹配核对页。页面源码已内嵌在模块中（base64），打开核对页不再联网，也不依赖 GitHub Raw 的访问。选择的报告仅在页面内处理。
- [g1.module](g1.module) 与 [G1-Check.sgmodule](G1-Check.sgmodule) 是保留的内嵌页面版本，也已补充相同的规则段。旧版二维码指向 g1.module。
- [g1-acq-diag.js](g1-acq-diag.js) 只在点击「发起链路探测」或你手动打开方案页时访问 `one.google.com`；其余时间只读取本机持久化记录，不向外部上传数据。
- G1 Check v2 模块不改写 Apple 或 Google 流量；G1 ACQ Diag 模块会按 g1-acq-plus 的规则改写 `one.google.com` 方案页响应（不改变 Apple/Google 的购买请求本身）。请勿在公开的 Issue 中附上原始报告、账号或收据。

页面逻辑通过 90 种状态组合的模拟测试。未在 iPhone 真机验证 Shadowrocket 导入与 Safari 显示。
