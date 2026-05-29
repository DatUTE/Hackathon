#!/bin/bash

echo "========================================"
echo "  Starting Local Web Server"
echo "========================================"
echo ""
echo "Your astrology app will open at:"
echo "http://localhost:8000"
echo ""
echo "Press Ctrl+C to stop the server"
echo "========================================"
echo ""

python3 -m http.server 8000
