INSERT INTO store_settings(id,data) VALUES(1,'{"name":"Guri Smash","city":"Salvador/BA","whatsapp":"5571999652575","accepting":true,"delivery_enabled":true,"pickup_enabled":true,"pickup_address":"","delivery_fee_cents":null,"minimum_cents":0,"notice":"Valores, disponibilidade e prazo de entrega serão confirmados pelo WhatsApp.","payment_methods":["Combinar pelo WhatsApp"]}') ON CONFLICT DO NOTHING;
INSERT INTO products(id,name,description,category,price_cents,image,image_style,sort_order) VALUES
('classic','Classic Smash','Simples, clássico e irresistível. O smash com a cara da Guri.','Smashes',NULL,'guri5.jpeg','poster',1),
('oklahoma','Oklahoma Smash','Carne smash, cebola caramelizada, queijo derretido e molho especial.','Smashes',NULL,'guri4.jpeg','poster',2),
('bbq-bacon','BBQ Bacon Smash','Carne smash, bacon crocante, queijo derretido, cebola caramelizada e molho BBQ.','Smashes',NULL,'guribacon.jpeg','poster',3),
('batata','Batata ondulada','Douradinha, crocante e finalizada com o tempero especial da casa.','Acompanhamentos',NULL,'guribatata.jpeg','fries',4) ON CONFLICT DO NOTHING;
