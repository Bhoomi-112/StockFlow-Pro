#!/bin/bash
# StockFlow Pro - Production Deployment Script for Ubuntu 22.04 LTS
# Usage: sudo bash deploy.sh
# Note: Run as root or with sudo

set -e

echo "🚀 Starting StockFlow Pro deployment..."

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
APP_DIR="/opt/stockflow"
REPO_URL="https://github.com/your-username/stockflow.git"  # Update this
DOMAIN="stockflow.example.com"  # Update this
APP_USER="stockflow"
MYSQL_USER="stockflow_app"
MYSQL_DB="ecommerce_inventory"

# ============================================================================
# 1. CHECK PREREQUISITES
# ============================================================================
echo -e "${YELLOW}[1/10] Checking prerequisites...${NC}"

check_command() {
    if ! command -v $1 &> /dev/null; then
        echo -e "${RED}Error: $1 is not installed${NC}"
        exit 1
    fi
}

check_command "sudo"
check_command "curl"

# ============================================================================
# 2. UPDATE SYSTEM
# ============================================================================
echo -e "${YELLOW}[2/10] Updating system packages...${NC}"
apt-get update
apt-get upgrade -y

# ============================================================================
# 3. INSTALL DEPENDENCIES
# ============================================================================
echo -e "${YELLOW}[3/10] Installing system dependencies...${NC}"

apt-get install -y \
    python3.11 \
    python3.11-venv \
    python3-pip \
    mysql-server \
    mysql-client \
    nginx \
    git \
    curl \
    certbot \
    python3-certbot-nginx \
    supervisor \
    ufw \
    vim \
    htop

# ============================================================================
# 4. CREATE APPLICATION USER
# ============================================================================
echo -e "${YELLOW}[4/10] Creating application user...${NC}"

if ! id "$APP_USER" &>/dev/null; then
    useradd -m -s /bin/bash $APP_USER
    echo -e "${GREEN}Created user: $APP_USER${NC}"
else
    echo -e "${GREEN}User $APP_USER already exists${NC}"
fi

# ============================================================================
# 5. CLONE OR PULL APPLICATION CODE
# ============================================================================
echo -e "${YELLOW}[5/10] Setting up application directory...${NC}"

if [ ! -d "$APP_DIR" ]; then
    mkdir -p $APP_DIR
    cd $APP_DIR
    git clone $REPO_URL .
else
    cd $APP_DIR
    git pull origin main
fi

chown -R $APP_USER:$APP_USER $APP_DIR

# ============================================================================
# 6. SETUP PYTHON VIRTUAL ENVIRONMENT
# ============================================================================
echo -e "${YELLOW}[6/10] Setting up Python virtual environment...${NC}"

cd $APP_DIR/backend
sudo -u $APP_USER python3.11 -m venv venv
sudo -u $APP_USER venv/bin/pip install --upgrade pip setuptools wheel
sudo -u $APP_USER venv/bin/pip install -r requirements.txt

echo -e "${GREEN}Virtual environment ready${NC}"

# ============================================================================
# 7. CONFIGURE DATABASE
# ============================================================================
echo -e "${YELLOW}[7/10] Configuring MySQL database...${NC}"

# Start MySQL if not running
systemctl start mysql
systemctl enable mysql

# Create database user and database
mysql -u root -e "
CREATE DATABASE IF NOT EXISTS $MYSQL_DB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '$MYSQL_USER'@'localhost' IDENTIFIED BY 'CHANGE_ME_PASSWORD';
GRANT ALL PRIVILEGES ON $MYSQL_DB.* TO '$MYSQL_USER'@'localhost';
FLUSH PRIVILEGES;
"

# Apply SQL schema in order
mysql -u $MYSQL_USER -pCHANGE_ME_PASSWORD $MYSQL_DB < $APP_DIR/backend/sql/schema.sql
mysql -u $MYSQL_USER -pCHANGE_ME_PASSWORD $MYSQL_DB < $APP_DIR/backend/sql/views.sql
mysql -u $MYSQL_USER -pCHANGE_ME_PASSWORD $MYSQL_DB < $APP_DIR/backend/sql/procedures.sql
mysql -u $MYSQL_USER -pCHANGE_ME_PASSWORD $MYSQL_DB < $APP_DIR/backend/sql/triggers.sql

echo -e "${GREEN}Database initialized${NC}"

# ============================================================================
# 8. CREATE ENVIRONMENT FILE
# ============================================================================
echo -e "${YELLOW}[8/10] Creating environment configuration...${NC}"

cat > $APP_DIR/backend/.env << EOF
DB_HOST=localhost
DB_USER=$MYSQL_USER
DB_PASSWORD=CHANGE_ME_PASSWORD
DB_NAME=$MYSQL_DB
JWT_SECRET_KEY=$(openssl rand -hex 32)
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60
ENVIRONMENT=production
DEBUG=false
EOF

chown $APP_USER:$APP_USER $APP_DIR/backend/.env
chmod 600 $APP_DIR/backend/.env

echo -e "${GREEN}Environment file created (update DB_PASSWORD manually)${NC}"

# ============================================================================
# 9. SETUP SYSTEMD SERVICE
# ============================================================================
echo -e "${YELLOW}[9/10] Setting up FastAPI systemd service...${NC}"

cp $APP_DIR/stockflow-api.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable stockflow-api
systemctl start stockflow-api

echo -e "${GREEN}FastAPI service registered${NC}"

# ============================================================================
# 10. CONFIGURE NGINX
# ============================================================================
echo -e "${YELLOW}[10/10] Configuring Nginx...${NC}"

cp $APP_DIR/nginx.conf /etc/nginx/sites-available/stockflow

# Update domain in nginx config
sed -i "s/stockflow\.example\.com/$DOMAIN/g" /etc/nginx/sites-available/stockflow

# Enable site
ln -sf /etc/nginx/sites-available/stockflow /etc/nginx/sites-enabled/stockflow

# Remove default site
rm -f /etc/nginx/sites-enabled/default

# Test nginx config
nginx -t

# Start nginx
systemctl restart nginx
systemctl enable nginx

echo -e "${GREEN}Nginx configured${NC}"

# ============================================================================
# 11. SETUP SSL WITH CERTBOT
# ============================================================================
echo -e "${YELLOW}Setting up SSL certificate...${NC}"

certbot certonly --nginx -d $DOMAIN -d www.$DOMAIN --agree-tos --no-eff-email -m admin@$DOMAIN

echo -e "${GREEN}SSL certificate obtained${NC}"

# ============================================================================
# 12. CONFIGURE FIREWALL
# ============================================================================
echo -e "${YELLOW}Configuring firewall...${NC}"

ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw enable

echo -e "${GREEN}Firewall configured${NC}"

# ============================================================================
# 13. DEPLOYMENT COMPLETE
# ============================================================================
echo
echo -e "${GREEN}✅ StockFlow Pro deployment complete!${NC}"
echo
echo "📋 Next steps:"
echo "  1. Update MySQL password in: $APP_DIR/backend/.env"
echo "  2. Update JWT_SECRET_KEY in: $APP_DIR/backend/.env"
echo "  3. Verify service status:"
echo "     sudo systemctl status stockflow-api"
echo "     sudo systemctl status nginx"
echo "  4. Check logs:"
echo "     sudo journalctl -u stockflow-api -f"
echo "  5. Access your app:"
echo "     https://$DOMAIN"
echo
echo "🔒 Recommended security tasks:"
echo "  - Set up automated backups for MySQL"
echo "  - Configure log rotation"
echo "  - Set up monitoring/alerts"
echo "  - Review nginx security headers"
echo "  - Enable fail2ban for SSH protection"
echo
echo -e "${YELLOW}⚠️  Important: Update secrets in .env file before going live!${NC}"
