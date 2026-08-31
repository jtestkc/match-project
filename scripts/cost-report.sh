#!/bin/bash
# Monthly cost report
START_DATE=$(date +%Y-%m-01)
END_DATE=$(date +%Y-%m-%d)
echo "BEAT-Match Cost Report"
echo "====================="
echo "Period: $START_DATE to $END_DATE"
echo ""
aws ce get-cost-and-usage --time-period Start=$START_DATE,End=$END_DATE --granularity MONTHLY --metrics "BlendedCost" --region ap-south-1 --query 'ResultsByTime[0].Total.BlendedCost' --output table
