#!/bin/bash
#
# Update MMS Seed Data
# Usage: ./scripts/update-seed.sh
#
# This script helps you customize the default users, warehouses, and sample data
# before deploying to your company.
#

set -e

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${BLUE}========================================${NC}"
echo -e "${BLUE}   MMS Seed Data Customization${NC}"
echo -e "${BLUE}========================================${NC}"
echo ""

echo "This script helps you customize the initial database seed."
echo "Modify the values below to match your company's details."
echo ""

# Get current seed file
SEED_FILE="backend/src/database/seed.js"

if [ ! -f "$SEED_FILE" ]; then
  echo "Error: Seed file not found at $SEED_FILE"
  exit 1
fi

echo -e "${YELLOW}Current default users:${NC}"
echo "  - admin@mms.com (password: Password123!)"
echo "  - manager@mms.com (password: Password123!)"
echo "  - staff1@mms.com (password: Password123!)"
echo "  - staff2@mms.com (password: Password123!)"
echo ""

read -p "Do you want to customize the seed data? (y/n): " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
  echo "No changes made."
  exit 0
fi

echo ""
echo -e "${YELLOW}Step 1: Admin User${NC}"
read -p "Admin email (default: admin@mms.com): " admin_email
admin_email=${admin_email:-admin@mms.com}
read -p "Admin first name (default: System): " admin_first
admin_first=${admin_first:-System}
read -p "Admin last name (default: Admin): " admin_last
admin_last=${admin_last:-Admin}

echo ""
echo -e "${YELLOW}Step 2: Warehouses/Facilities${NC}"
read -p "Main facility name (default: Houston Facility): " facility_name
facility_name=${facility_name:-Houston Facility}
read -p "Main facility location (default: Houston, TX): " facility_location
facility_location=${facility_location:-Houston, TX}

echo ""
echo -e "${YELLOW}Step 3: Categories${NC}"
read -p "Do you want to use default categories (Raw Materials, Chemicals, etc.)? (y/n): " -n 1 -r
echo
use_default_categories=$REPLY

echo ""
echo -e "${GREEN}Creating customized seed file...${NC}"
echo ""

# Backup original
cp "$SEED_FILE" "${SEED_FILE}.bak"
echo "✓ Backup created: ${SEED_FILE}.bak"

# Create temporary sed commands
# Replace admin email
sed -i "s/admin@mms.com/$admin_email/g" "$SEED_FILE"
echo "✓ Updated admin email to: $admin_email"

# Replace admin name
sed -i "s/firstName: 'System'/firstName: '$admin_first'/g" "$SEED_FILE"
sed -i "s/lastName: 'Admin'/lastName: '$admin_last'/g" "$SEED_FILE"
echo "✓ Updated admin name to: $admin_first $admin_last"

# Replace facility name
sed -i "s/name: 'Houston Facility'/name: '$facility_name'/g" "$SEED_FILE"
echo "✓ Updated facility name to: $facility_name"

# Replace facility location
sed -i "s/location: 'Houston, TX'/location: '$facility_location'/g" "$SEED_FILE"
echo "✓ Updated facility location to: $facility_location"

echo ""
echo -e "${GREEN}✓ Seed file updated successfully!${NC}"
echo ""
echo "Next steps:"
echo "  1. Review the changes: cat $SEED_FILE | head -100"
echo "  2. Start the application: ./dev.sh"
echo "  3. The new seed data will be applied on first run"
echo ""
echo "To revert to defaults:"
echo "  cp ${SEED_FILE}.bak $SEED_FILE"
echo ""
