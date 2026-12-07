import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:url_launcher/url_launcher.dart';

class PrototypeView extends StatefulWidget {
  const PrototypeView({super.key});

  @override
  State<PrototypeView> createState() => _PrototypeViewState();
}

class _PrototypeViewState extends State<PrototypeView> {
  InAppWebViewController? _controller;
  bool _loading = true;
  bool _failed = false;
  Timer? _startupTimer;
  int _webViewGeneration = 0;

  @override
  void initState() {
    super.initState();
    _watchStartup();
  }

  void _watchStartup() {
    _startupTimer?.cancel();
    _startupTimer = Timer(const Duration(seconds: 30), () {
      if (mounted && _loading) {
        setState(() {
          _failed = true;
          _loading = false;
        });
      }
    });
  }

  void _retry() {
    setState(() {
      _controller = null;
      _failed = false;
      _loading = true;
      _webViewGeneration++;
    });
    _watchStartup();
  }

  @override
  void dispose() {
    _startupTimer?.cancel();
    super.dispose();
  }

  Future<void> _external(WebUri? url) async {
    final uri = Uri.tryParse(url?.toString() ?? '');
    if (uri == null || uri.scheme != 'https' || uri.host != '2gis.ru') {
      return;
    }
    final opened = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!opened && mounted) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('Не удалось открыть 2ГИС')));
    }
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: false,
    onPopInvokedWithResult: (didPop, result) async {
      if (didPop) return;
      final controller = _controller;
      if (controller != null && await controller.canGoBack()) {
        await controller.goBack();
      } else {
        await SystemNavigator.pop();
      }
    },
    child: Stack(
      fit: StackFit.expand,
      children: [
        InAppWebView(
          key: ValueKey(_webViewGeneration),
          initialFile: 'FreightMobilePrototype/index.html',
          initialSettings: InAppWebViewSettings(
            javaScriptEnabled: true,
            useShouldOverrideUrlLoading: true,
            supportMultipleWindows: true,
            javaScriptCanOpenWindowsAutomatically: false,
            disableContextMenu: false,
            supportZoom: true,
            isInspectable: false,
          ),
          onWebViewCreated: (controller) => _controller = controller,
          onLoadStop: (controller, url) {
            _startupTimer?.cancel();
            if (mounted) {
              setState(() {
                _loading = false;
                _failed = false;
              });
            }
          },
          onReceivedError: (controller, request, error) {
            if (request.isForMainFrame == true && mounted) {
              _startupTimer?.cancel();
              setState(() {
                _failed = true;
                _loading = false;
              });
            }
          },
          shouldOverrideUrlLoading: (controller, action) async {
            final url = action.request.url;
            if (url?.scheme == 'https' || url?.scheme == 'http') {
              await _external(url);
              return NavigationActionPolicy.CANCEL;
            }
            return NavigationActionPolicy.ALLOW;
          },
          onCreateWindow: (controller, action) async {
            await _external(action.request.url);
            return false;
          },
        ),
        if (_loading)
          const ColoredBox(
            color: Color(0xff17191b),
            child: Center(
              child: CircularProgressIndicator(color: Color(0xffff5c19)),
            ),
          ),
        if (_failed)
          ColoredBox(
            color: const Color(0xfff2f0e9),
            child: Center(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Text('Не удалось загрузить приложение'),
                  const Padding(
                    padding: EdgeInsets.all(24),
                    child: Text(
                      'Повторите запуск. Если ошибка сохраняется, обновите '
                      'Android System WebView и Chrome в Google Play.',
                      textAlign: TextAlign.center,
                    ),
                  ),
                  TextButton(onPressed: _retry, child: const Text('Повторить')),
                ],
              ),
            ),
          ),
      ],
    ),
  );
}
