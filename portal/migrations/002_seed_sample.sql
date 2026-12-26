-- Starter sample data (clearly flagged is_sample = true so users can explore immediately or clear in one click)

insert into jobs (id, name, client_name, address, phone, status, scope_summary, notes, is_sample, created_by)
values
  (
    'sample-job-solebury',
    'Solebury Cape Renovation & 2-Car Garage',
    'Sample Client — Miller Residence',
    '412 Sugan Road, Solebury, PA 18963',
    '(215) 555-0142',
    'active',
    'Whole-home cape renovation with 3 new front dormers, 24x26 attached two-car garage addition, new architectural shingle roof, and James Hardie clapboard siding.',
    'Permit #SOL-2026-084 posted on front post. Framing inspection passed. Andersen 400 Series windows scheduled for delivery Tuesday morning — stack inside garage bay 1. Confirm dormer cheek wall flashing detail before siding crew starts.',
    true,
    'sample'
  ),
  (
    'sample-job-river-rd',
    'River Road Kitchen & Primary Bath',
    'Sample Client — Henderson Home',
    '118 River Road, New Hope, PA 18938',
    '(215) 555-0188',
    'active',
    'Full gut kitchen remodel with 9-foot white oak island, custom range hood, mudroom built-ins, and primary bath curbless walk-in shower with radiant floor heat.',
    'Subfloor leveled 3/8 inch across kitchen-to-dining transition. Electrician rough-in complete for under-cabinet LEDs and island pop-up outlets. Plumber verified 2-inch shower drain center at 18 inches off finished north wall.',
    true,
    'sample'
  ),
  (
    'sample-job-buckingham',
    'Buckingham Timber Pavilion & Stone Porch',
    'Sample Client — Callahan Estate',
    '2890 Durham Road, Buckingham, PA 18912',
    '(215) 555-0193',
    'estimating',
    '20x28 Douglas fir timber-frame outdoor pavilion with bluestone patio, standing-seam metal roof, stone fireplace hearth, and cedar tongue-and-groove ceiling.',
    'Sonotube footing layout requires 42-inch frost depth per Buckingham Township code. Timber package quote pending from Bucks County Millwork — confirm 8x8 posts vs 10x10 posts with homeowner before finalizing estimate.',
    true,
    'sample'
  )
on conflict (id) do nothing;

insert into native_files (
  id, job_id, filename, original_ext, mime_type, size_bytes, category, tags, description, extracted_text, extraction_status, preview_json, upload_complete, is_sample, uploaded_by
)
values
  (
    'sample-file-solebury-takeoff',
    'sample-job-solebury',
    'Solebury-Cape-Material-Takeoff.csv',
    'csv',
    'text/csv',
    648,
    'estimates',
    'takeoff, roofing, siding, windows, framing',
    'Sample material takeoff for Solebury Cape renovation and attached 2-car garage.',
    'Item,Area,Quantity,Unit,Spec / Notes
Architectural Shingles (CertainTeed Landmark Pro),Main Roof + Garage,34,squares,Charcoal Black - includes 10% waste for 3 dormers
Ice & Water Shield,Eaves + Valleys + Dormers,8,rolls,200 sq ft per roll
James Hardie Cedarmill Clapboard 7.25",Exterior Siding,2640,sq ft,5-inch exposure - Arctic White factory prime
Garage Overhead Doors,Garage Addition,2,ea,9 ft x 8 ft insulated carriage-house steel doors (RO 9''-3" x 8''-1.5")
Andersen 400 Series Double-Hung,Dormers + Second Floor,11,ea,3052 size - RO 32-3/8" W x 61-1/4" H
LVL Ridge Beam 1-3/4" x 14",Garage Roof Framing,2,ea,26 ft length - double ply glued and nailed
5/8" CDX Roof Sheathing,Garage + Dormers,48,sheets,4x8 panels with H-clips',
    'indexed',
    '{"sheets":[{"name":"Takeoff","rows":[["Item","Area","Quantity","Unit","Spec / Notes"],["Architectural Shingles (CertainTeed Landmark Pro)","Main Roof + Garage","34","squares","Charcoal Black - includes 10% waste for 3 dormers"],["Ice & Water Shield","Eaves + Valleys + Dormers","8","rolls","200 sq ft per roll"],["James Hardie Cedarmill Clapboard 7.25\"","Exterior Siding","2640","sq ft","5-inch exposure - Arctic White factory prime"],["Garage Overhead Doors","Garage Addition","2","ea","9 ft x 8 ft insulated carriage-house steel doors (RO 9''-3\" x 8''-1.5\")"],["Andersen 400 Series Double-Hung","Dormers + Second Floor","11","ea","3052 size - RO 32-3/8\" W x 61-1/4\" H"],["LVL Ridge Beam 1-3/4\" x 14\"","Garage Roof Framing","2","ea","26 ft length - double ply glued and nailed"],["5/8\" CDX Roof Sheathing","Garage + Dormers","48","sheets","4x8 panels with H-clips"]]}]}',
    true,
    true,
    'sample'
  ),
  (
    'sample-file-river-specs',
    'sample-job-river-rd',
    'River-Road-Kitchen-Bath-Specs.txt',
    'txt',
    'text/plain',
    928,
    'specs',
    'kitchen, bath, rough openings, appliances, tile',
    'Sample field spec sheet for River Road kitchen cabinetry, appliance rough-ins, and primary bath finishes.',
    'CWENAR CONSTRUCTION — FIELD SPEC SHEET (SAMPLE)
Job: River Road Kitchen & Primary Bath (118 River Road, New Hope, PA)

KITCHEN DIMENSIONS & APPLIANCE ROUGH-INS
- Overall Kitchen Footprint: 19 ft 4 in x 14 ft 8 in (283.6 sq ft)
- Ceiling Height (finished): 9 ft 0 in
- Center Island: 108 in L x 42 in W x 36 in H (white oak base, Taj Mahal quartzite top, 12 in overhang on seating side)
- Wolf 36" Dual-Fuel Range: 36-1/8 in exact cabinet opening; gas stub 6 in off floor, 10 in from right side
- Range Hood Insert Rough Opening: 36 in W x 30 in H; 8-inch rigid galvanized duct vented straight through exterior east wall
- Sub-Zero 36" Built-In Fridge: Rough opening 35-1/2 in W x 83-3/4 in H x 24 in D
- Hardwood Flooring: 5-inch Rift & Quartered White Oak, 315 sq ft ordered (includes 10% waste)

PRIMARY BATH SPECS
- Curbless Walk-In Shower: 60 in L x 42 in W (17.5 sq ft); Schluter-KERDI linear drain at north wall
- Double Vanity Cabinet: 72 in W x 21 in D x 34-1/2 in H; dual sinks centered at 18 in from each end
- Heated Floor Mat: 48 sq ft Nuheat cable system on dedicated 20A GFCI circuit',
    'indexed',
    '',
    true,
    true,
    'sample'
  ),
  (
    'sample-file-buckingham-framing',
    'sample-job-buckingham',
    'Buckingham-Pavilion-Framing-Notes.md',
    'md',
    'text/markdown',
    635,
    'plans',
    'pavilion, timber frame, footings, metal roof',
    'Sample structural framing and footing notes for the Buckingham 20x28 timber pavilion.',
    '# Buckingham Timber Pavilion — Framing & Footing Notes (Sample)

- Footprint: 20 ft 0 in x 28 ft 0 in (560 sq ft covered area)
- Main Posts: (6) 8x8 #1 Free-of-Heart-Center Douglas Fir posts at 10 ft clear height
- Footings: (6) 24-inch diameter concrete piers, 42 inches below finished grade (Buckingham Township frost line)
- Estimated Pier Concrete: 3.1 cubic yards (order 3.5 cu yd ready-mix, 4000 PSI air-entrained)
- Roof Pitch: 6/12 gable with exposed king-post trusses on 14 ft centers
- Roofing: 24-gauge matte black standing-seam metal panels, 16-inch pan width (715 sq ft roof area incl. 18-inch overhangs)
- Ceiling Decking: 1x6 Western Red Cedar T&G, approx. 760 sq ft with 8% waste',
    'indexed',
    '',
    true,
    true,
    'sample'
  ),
  (
    'sample-file-company-standards',
    null,
    'Cwenar-Standard-Field-Checklist.txt',
    'txt',
    'text/plain',
    522,
    'notes',
    'standards, framing, checklist, company',
    'Sample company-wide Cwenar Construction field reference and pre-pour / framing checklist.',
    'CWENAR CONSTRUCTION — COMPANY FIELD STANDARDS (SAMPLE)
New Hope & Bucks County, PA · Since 1995

1. Frost Depth: Verify 36" minimum (42" in Solebury/Buckingham clay zones) before calling footing inspection.
2. Rough Openings: Verify actual window/door manufacturer spec sheets on site before cutting headers — never rely on callout size alone.
3. Drywall & Finish Protection: Ram Board on all existing hardwood floors prior to demolition.
4. Waste Factors (Estimating Defaults):
   - Hardwood & Tile: +10% (straight lay), +15% (herringbone/diagonal)
   - Roofing Shingles: +10% gable, +15% hip/dormers
   - Siding & Trim: +10%',
    'indexed',
    '',
    true,
    true,
    'sample'
  )
on conflict (id) do nothing;

insert into file_chunks (file_id, chunk_index, data_base64)
values
  (
    'sample-file-solebury-takeoff',
    0,
    encode(convert_to(
'Item,Area,Quantity,Unit,Spec / Notes
Architectural Shingles (CertainTeed Landmark Pro),Main Roof + Garage,34,squares,Charcoal Black - includes 10% waste for 3 dormers
Ice & Water Shield,Eaves + Valleys + Dormers,8,rolls,200 sq ft per roll
James Hardie Cedarmill Clapboard 7.25",Exterior Siding,2640,sq ft,5-inch exposure - Arctic White factory prime
Garage Overhead Doors,Garage Addition,2,ea,9 ft x 8 ft insulated carriage-house steel doors (RO 9''-3" x 8''-1.5")
Andersen 400 Series Double-Hung,Dormers + Second Floor,11,ea,3052 size - RO 32-3/8" W x 61-1/4" H
LVL Ridge Beam 1-3/4" x 14",Garage Roof Framing,2,ea,26 ft length - double ply glued and nailed
5/8" CDX Roof Sheathing,Garage + Dormers,48,sheets,4x8 panels with H-clips', 'UTF8'), 'base64')
  ),
  (
    'sample-file-river-specs',
    0,
    encode(convert_to(
'CWENAR CONSTRUCTION — FIELD SPEC SHEET (SAMPLE)
Job: River Road Kitchen & Primary Bath (118 River Road, New Hope, PA)

KITCHEN DIMENSIONS & APPLIANCE ROUGH-INS
- Overall Kitchen Footprint: 19 ft 4 in x 14 ft 8 in (283.6 sq ft)
- Ceiling Height (finished): 9 ft 0 in
- Center Island: 108 in L x 42 in W x 36 in H (white oak base, Taj Mahal quartzite top, 12 in overhang on seating side)
- Wolf 36" Dual-Fuel Range: 36-1/8 in exact cabinet opening; gas stub 6 in off floor, 10 in from right side
- Range Hood Insert Rough Opening: 36 in W x 30 in H; 8-inch rigid galvanized duct vented straight through exterior east wall
- Sub-Zero 36" Built-In Fridge: Rough opening 35-1/2 in W x 83-3/4 in H x 24 in D
- Hardwood Flooring: 5-inch Rift & Quartered White Oak, 315 sq ft ordered (includes 10% waste)

PRIMARY BATH SPECS
- Curbless Walk-In Shower: 60 in L x 42 in W (17.5 sq ft); Schluter-KERDI linear drain at north wall
- Double Vanity Cabinet: 72 in W x 21 in D x 34-1/2 in H; dual sinks centered at 18 in from each end
- Heated Floor Mat: 48 sq ft Nuheat cable system on dedicated 20A GFCI circuit', 'UTF8'), 'base64')
  ),
  (
    'sample-file-buckingham-framing',
    0,
    encode(convert_to(
'# Buckingham Timber Pavilion — Framing & Footing Notes (Sample)

- Footprint: 20 ft 0 in x 28 ft 0 in (560 sq ft covered area)
- Main Posts: (6) 8x8 #1 Free-of-Heart-Center Douglas Fir posts at 10 ft clear height
- Footings: (6) 24-inch diameter concrete piers, 42 inches below finished grade (Buckingham Township frost line)
- Estimated Pier Concrete: 3.1 cubic yards (order 3.5 cu yd ready-mix, 4000 PSI air-entrained)
- Roof Pitch: 6/12 gable with exposed king-post trusses on 14 ft centers
- Roofing: 24-gauge matte black standing-seam metal panels, 16-inch pan width (715 sq ft roof area incl. 18-inch overhangs)
- Ceiling Decking: 1x6 Western Red Cedar T&G, approx. 760 sq ft with 8% waste', 'UTF8'), 'base64')
  ),
  (
    'sample-file-company-standards',
    0,
    encode(convert_to(
'CWENAR CONSTRUCTION — COMPANY FIELD STANDARDS (SAMPLE)
New Hope & Bucks County, PA · Since 1995

1. Frost Depth: Verify 36" minimum (42" in Solebury/Buckingham clay zones) before calling footing inspection.
2. Rough Openings: Verify actual window/door manufacturer spec sheets on site before cutting headers — never rely on callout size alone.
3. Drywall & Finish Protection: Ram Board on all existing hardwood floors prior to demolition.
4. Waste Factors (Estimating Defaults):
   - Hardwood & Tile: +10% (straight lay), +15% (herringbone/diagonal)
   - Roofing Shingles: +10% gable, +15% hip/dormers
   - Siding & Trim: +10%', 'UTF8'), 'base64')
  )
on conflict (file_id, chunk_index) do nothing;

insert into measurements (id, job_id, area, label, value, unit, category, notes, source_file_id, is_sample, created_by)
values
  ('sample-m-1', 'sample-job-solebury', 'Garage Addition', 'Garage Footprint', '24 ft x 26 ft (624)', 'sq ft', 'dimensions', 'Attached two-car garage with mudroom connector', 'sample-file-solebury-takeoff', true, 'sample'),
  ('sample-m-2', 'sample-job-solebury', 'Garage Addition', 'Overhead Door Rough Openings (x2)', '9''-3" W x 8''-1.5" H', 'in/ft', 'rough_opening', 'For 9x8 insulated carriage-house doors', 'sample-file-solebury-takeoff', true, 'sample'),
  ('sample-m-3', 'sample-job-solebury', 'Dormers & 2nd Floor', 'Andersen 400 Window RO (3052)', '32-3/8" W x 61-1/4" H', 'in', 'rough_opening', '11 total units across 3 dormers and second floor', 'sample-file-solebury-takeoff', true, 'sample'),
  ('sample-m-4', 'sample-job-solebury', 'Exterior', 'James Hardie Siding Takeoff', '2,640', 'sq ft', 'takeoff', '7.25" Cedarmill clapboard, 5" exposure, Arctic White', 'sample-file-solebury-takeoff', true, 'sample'),
  ('sample-m-5', 'sample-job-solebury', 'Roofing', 'Architectural Shingles', '34', 'squares', 'takeoff', 'CertainTeed Landmark Pro Charcoal Black incl. 10% waste', 'sample-file-solebury-takeoff', true, 'sample'),
  ('sample-m-6', 'sample-job-river-rd', 'Kitchen', 'Kitchen Overall Footprint', '19''-4" x 14''-8" (283.6)', 'sq ft', 'dimensions', '9 ft 0 in finished ceiling height', 'sample-file-river-specs', true, 'sample'),
  ('sample-m-7', 'sample-job-river-rd', 'Kitchen', 'Center Island Dimensions', '108" L x 42" W x 36" H', 'in', 'finish', 'White oak base, Taj Mahal quartzite top, 12" seating overhang', 'sample-file-river-specs', true, 'sample'),
  ('sample-m-8', 'sample-job-river-rd', 'Kitchen', 'Range Hood Insert Rough Opening', '36" W x 30" H', 'in', 'rough_opening', '8" rigid duct straight out exterior east wall', 'sample-file-river-specs', true, 'sample'),
  ('sample-m-9', 'sample-job-river-rd', 'Kitchen', 'Sub-Zero 36" Fridge Rough Opening', '35-1/2" W x 83-3/4" H x 24" D', 'in', 'rough_opening', 'Dedicated 15A outlet centered in upper alcove', 'sample-file-river-specs', true, 'sample'),
  ('sample-m-10', 'sample-job-river-rd', 'Primary Bath', 'Curbless Walk-In Shower', '60" L x 42" W (17.5 sq ft)', 'in', 'dimensions', 'Schluter-KERDI linear drain at north wall, 2" drain center 18" off wall', 'sample-file-river-specs', true, 'sample'),
  ('sample-m-11', 'sample-job-river-rd', 'Primary Bath', 'Double Vanity Cabinet', '72" W x 21" D x 34-1/2" H', 'in', 'finish', 'Dual sinks centered 18" from each end', 'sample-file-river-specs', true, 'sample'),
  ('sample-m-12', 'sample-job-buckingham', 'Pavilion', 'Pavilion Footprint', '20 ft x 28 ft (560)', 'sq ft', 'dimensions', '10 ft clear post height, 6/12 gable roof pitch', 'sample-file-buckingham-framing', true, 'sample'),
  ('sample-m-13', 'sample-job-buckingham', 'Footings', 'Concrete Pier Depth & Volume', '42" deep · 3.5 cu yd order', 'cu yd', 'structural', '(6) 24" diameter sonotubes, 4000 PSI air-entrained', 'sample-file-buckingham-framing', true, 'sample'),
  ('sample-m-14', 'sample-job-buckingham', 'Roofing', 'Standing-Seam Metal Roof Area', '715', 'sq ft', 'takeoff', '24-gauge matte black, 16" pan width incl. 18" overhangs', 'sample-file-buckingham-framing', true, 'sample')
on conflict (id) do nothing;
